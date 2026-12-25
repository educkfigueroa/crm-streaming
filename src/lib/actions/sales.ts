"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getPlataformaByValue, PLATAFORMA_IPTV } from "@/lib/constants";
import { calcularEstado, todayDateOnly } from "@/lib/utils";
import type { SubscriptionWithDetails } from "@/types";

/* ------------------------------------------------------------------ */
/* Datos para el asistente de "Nueva venta"                            */
/* ------------------------------------------------------------------ */

export interface SaleClient {
  id: string;
  nombre: string;
  alias: string | null;
  whatsapp: string | null;
}

export interface SaleAccount {
  id: string;
  plataforma: string;
  label: string;
  correo: string | null;
  total: number;
  usados: number;
  libres: number;
  perfiles: string[];
}

export async function getSaleOptions(): Promise<{
  clients: SaleClient[];
  accounts: SaleAccount[];
}> {
  const supabase = await createClient();
  const [clientsRes, accountsRes] = await Promise.all([
    supabase
      .from("clients")
      .select("id, nombre_completo, alias, whatsapp")
      .order("nombre_completo"),
    supabase
      .from("accounts")
      .select(
        "id, plataforma, correo, total_perfiles, subscriptions(nombre_perfil, estado)",
      )
      .neq("plataforma", PLATAFORMA_IPTV.value),
  ]);

  const clients = (clientsRes.data ?? []).map((c) => ({
    id: c.id as string,
    nombre: c.nombre_completo as string,
    alias: (c.alias as string | null) ?? null,
    whatsapp: (c.whatsapp as string | null) ?? null,
  }));

  const accounts = (accountsRes.data ?? []).map((a) => {
    const subs = (
      (a.subscriptions as { nombre_perfil: string; estado: string }[]) ?? []
    ).filter((s) => s.estado !== "Suspendido");
    const total = (a.total_perfiles as number) ?? 1;
    return {
      id: a.id as string,
      plataforma: a.plataforma as string,
      label:
        getPlataformaByValue(a.plataforma as string)?.label ??
        (a.plataforma as string),
      correo: (a.correo as string | null) ?? null,
      total,
      usados: subs.length,
      libres: Math.max(0, total - subs.length),
      perfiles: subs.map((s) => s.nombre_perfil),
    };
  });

  return { clients, accounts };
}

/* ------------------------------------------------------------------ */
/* Registrar una venta (cliente existente o nuevo + suscripción)       */
/* ------------------------------------------------------------------ */

const SaleSchema = z.object({
  cliente: z.union([
    z.object({ id: z.string().uuid() }),
    z.object({
      nombre: z
        .string()
        .trim()
        .min(2, "Escribe el nombre del cliente")
        .max(200),
      whatsapp: z.string().trim().max(20).optional().nullable(),
    }),
  ]),
  cuentaId: z.string().uuid("Elige una cuenta"),
  nombrePerfil: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del perfil")
    .max(200),
  meses: z.number().int().min(1).max(12),
  precio: z.number().min(0).max(100000).nullable(),
  fechaInicio: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export type SaleInput = z.infer<typeof SaleSchema>;

function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export async function createSale(
  input: SaleInput,
): Promise<{
  error?: string;
  success?: boolean;
  clienteId?: string;
  vence?: string;
}> {
  const parsed = SaleSchema.safeParse(input);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  const data = parsed.data;
  const supabase = await createClient();

  // Cliente: existente o nuevo
  let clienteId: string;
  if ("id" in data.cliente) {
    clienteId = data.cliente.id;
  } else {
    const { data: created, error } = await supabase
      .from("clients")
      .insert({
        nombre_completo: data.cliente.nombre,
        whatsapp: data.cliente.whatsapp?.replace(/[^\d+]/g, "") || null,
      })
      .select("id")
      .single();
    if (error || !created) {
      console.error("Error creating client in sale:", error);
      return { error: "No se pudo crear el cliente" };
    }
    clienteId = created.id;
  }

  const inicio = data.fechaInicio ?? todayDateOnly();
  const vence = addMonths(inicio, data.meses);
  const { error } = await supabase.from("subscriptions").insert({
    cliente_id: clienteId,
    cuenta_id: data.cuentaId,
    nombre_perfil: data.nombrePerfil,
    fecha_inicio: inicio,
    fecha_vencimiento: vence,
    precio_cobrado: data.precio,
    estado: calcularEstado(vence),
  });
  if (error) {
    console.error("Error creating sale:", error);
    return { error: "No se pudo registrar la venta", clienteId };
  }

  return { success: true, clienteId, vence };
}

/* ------------------------------------------------------------------ */
/* Ficha de cliente                                                     */
/* ------------------------------------------------------------------ */

export interface ClientDetail {
  id: string;
  nombre: string;
  alias: string | null;
  whatsapp: string | null;
  notas: string | null;
  creado: string | null;
  suscripciones: SubscriptionWithDetails[];
}

export async function getClientDetail(
  id: string,
): Promise<ClientDetail | null> {
  if (!z.string().uuid().safeParse(id).success) return null;
  const supabase = await createClient();
  const [clientRes, subsRes] = await Promise.all([
    supabase
      .from("clients")
      .select("id, nombre_completo, alias, whatsapp, notas, created_at")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("subscriptions")
      .select(
        `*, clients (id, nombre_completo, alias, whatsapp),
        accounts (id, plataforma, correo, usuario_xtream, url_server, servidor_xtream)`,
      )
      .eq("cliente_id", id)
      .order("fecha_vencimiento", { ascending: true }),
  ]);
  const c = clientRes.data;
  if (!c) return null;
  return {
    id: c.id,
    nombre: c.nombre_completo,
    alias: c.alias,
    whatsapp: c.whatsapp,
    notas: c.notas,
    creado: c.created_at,
    suscripciones: (subsRes.data ?? []) as unknown as SubscriptionWithDetails[],
  };
}

/* ------------------------------------------------------------------ */
/* Lista de clientes con su resumen                                     */
/* ------------------------------------------------------------------ */

export interface ClientOverview {
  id: string;
  nombre: string;
  alias: string | null;
  whatsapp: string | null;
  perfiles: number;
  /** Próximo vencimiento entre sus perfiles no suspendidos (YYYY-MM-DD). */
  proximo: string | null;
}

export async function getClientsOverview(): Promise<ClientOverview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .select("id, nombre_completo, alias, whatsapp, subscriptions(fecha_vencimiento, estado)")
    .order("nombre_completo");
  if (error) {
    console.error("Error fetching clients overview:", error);
    return [];
  }
  return (data ?? []).map((c) => {
    const subs = ((c.subscriptions as { fecha_vencimiento: string; estado: string }[]) ?? []).filter(
      (s) => s.estado !== "Suspendido"
    );
    const proximo = subs.map((s) => s.fecha_vencimiento).sort()[0] ?? null;
    return {
      id: c.id as string,
      nombre: c.nombre_completo as string,
      alias: (c.alias as string | null) ?? null,
      whatsapp: (c.whatsapp as string | null) ?? null,
      perfiles: subs.length,
      proximo,
    };
  });
}
