import "server-only";

import { tool } from "ai";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  getFinancialSummary,
  getMonthlyRevenue,
} from "@/lib/actions/dashboard";
import { renewSubscription } from "@/lib/actions/subscriptions";
import { getPlataformaByValue } from "@/lib/constants";
import { addDaysDateOnly, daysUntil, todayDateOnly } from "@/lib/utils";
import {
  generateExpiryMessage,
  generateRenewalMessage,
  getWhatsAppUrl,
} from "@/lib/whatsapp";
import type { SubscriptionWithDetails } from "@/types";

/*
 * Herramientas del asistente.
 * - Las de lectura se ejecutan solas y NUNCA devuelven contraseñas ni PIN de perfiles.
 * - Las de escritura requieren confirmación del usuario (ver WRITE_TOOLS) y quedan
 *   registradas en la tabla assistant_actions.
 */

const uuid = z.string().uuid();
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato YYYY-MM-DD");
const ESTADOS = ["Activo", "Por Vencer", "Vencido", "Suspendido"] as const;

/** Frase que ve el usuario en la tarjeta de confirmación (con nombres, no ids). */
const resumen = z
  .string()
  .min(3)
  .max(200)
  .describe(
    'Descripción breve en español de la acción para la tarjeta de confirmación, con nombres de cliente y plataforma. Ej.: "Renovar Netflix · Perfil 3 de María López por 1 mes"',
  );

// Columnas permitidas: nada de contraseña ni pin_perfil.
const SUB_COLS = `id, cliente_id, cuenta_id, nombre_perfil, fecha_inicio, fecha_vencimiento, precio_cobrado, estado,
  clients (id, nombre_completo, alias, whatsapp),
  accounts (id, plataforma, correo)`;

function platformLabel(value: string | null | undefined): string {
  if (!value) return "Sin cuenta";
  return getPlataformaByValue(value)?.label ?? value;
}

function summarize(sub: SubscriptionWithDetails) {
  const c = (sub.clients ?? {}) as {
    id?: string;
    nombre_completo?: string;
    alias?: string | null;
  };
  return {
    id: sub.id,
    cliente: c.nombre_completo ?? null,
    clienteId: c.id ?? sub.cliente_id,
    alias: c.alias ?? null,
    plataforma: platformLabel(sub.accounts?.plataforma),
    cuentaId: sub.cuenta_id,
    perfil: sub.nombre_perfil,
    inicio: sub.fecha_inicio,
    vence: sub.fecha_vencimiento,
    diasParaVencer: daysUntil(sub.fecha_vencimiento),
    precio: sub.precio_cobrado,
    estado: sub.estado,
  };
}

async function logAction(
  toolName: string,
  input: unknown,
  before: unknown,
  after: unknown,
  error?: string,
) {
  try {
    const supabase = await createClient();
    await supabase.from("assistant_actions").insert({
      tool: toolName,
      input,
      before: before ?? null,
      after: after ?? null,
      ok: !error,
      error: error ?? null,
    });
  } catch (e) {
    console.error("[assistant] No se pudo registrar la acción:", e);
  }
}

/* ---------------------------- Lectura ---------------------------- */

const buscarClientes = tool({
  description:
    "Busca clientes por nombre, alias o WhatsApp. Devuelve id, nombre, alias, WhatsApp, notas y cuántas suscripciones tiene.",
  inputSchema: z.object({
    texto: z.string().min(1).describe("Nombre, alias o número a buscar"),
  }),
  execute: async ({ texto }) => {
    const supabase = await createClient();
    const like = `%${texto.replace(/[\\%_,()]/g, "")}%`;
    const { data, error } = await supabase
      .from("clients")
      .select(
        "id, nombre_completo, alias, whatsapp, notas, subscriptions(count)",
      )
      .or(
        `nombre_completo.ilike.${like},alias.ilike.${like},whatsapp.ilike.${like}`,
      )
      .limit(10);
    if (error) return { error: "No se pudo buscar clientes" };
    return {
      clientes: (data ?? []).map((c) => ({
        id: c.id,
        nombre: c.nombre_completo,
        alias: c.alias,
        whatsapp: c.whatsapp,
        notas: c.notas,
        suscripciones:
          (c.subscriptions as unknown as { count: number }[])?.[0]?.count ?? 0,
      })),
    };
  },
});

const buscarSuscripciones = tool({
  description:
    "Lista suscripciones con filtros opcionales por cliente, plataforma o estado. Para vencimientos usa verVencimientos.",
  inputSchema: z.object({
    clienteId: uuid.optional(),
    plataforma: z
      .string()
      .optional()
      .describe("Valor de plataforma, por ejemplo netflix, disney, iptv"),
    estado: z.enum(ESTADOS).optional(),
  }),
  execute: async ({ clienteId, plataforma, estado }) => {
    const supabase = await createClient();
    let q = supabase
      .from("subscriptions")
      .select(SUB_COLS)
      .order("fecha_vencimiento")
      .limit(50);
    if (clienteId) q = q.eq("cliente_id", clienteId);
    if (estado) q = q.eq("estado", estado);
    const { data, error } = await q;
    if (error) return { error: "No se pudo leer las suscripciones" };
    let subs = (data as unknown as SubscriptionWithDetails[]).map(summarize);
    if (plataforma) {
      const p = plataforma.toLowerCase();
      subs = subs.filter((s) => s.plataforma.toLowerCase().includes(p));
    }
    return { total: subs.length, suscripciones: subs };
  },
});

const verVencimientos = tool({
  description:
    "Suscripciones vencidas y las que vencen en los próximos N días (por defecto 7), ordenadas por fecha.",
  inputSchema: z.object({
    dias: z.number().int().min(0).max(60).default(7),
    incluirVencidas: z.boolean().default(true),
  }),
  execute: async ({ dias, incluirVencidas }) => {
    const supabase = await createClient();
    const hoy = todayDateOnly();
    let q = supabase
      .from("subscriptions")
      .select(SUB_COLS)
      .lte("fecha_vencimiento", addDaysDateOnly(hoy, dias))
      .neq("estado", "Suspendido")
      .order("fecha_vencimiento")
      .limit(100);
    if (!incluirVencidas) q = q.gte("fecha_vencimiento", hoy);
    const { data, error } = await q;
    if (error) return { error: "No se pudo leer los vencimientos" };
    const subs = (data as unknown as SubscriptionWithDetails[]).map(summarize);
    return {
      hoy,
      vencidas: subs.filter((s) => s.diasParaVencer < 0),
      vencenHoy: subs.filter((s) => s.diasParaVencer === 0),
      proximas: subs.filter((s) => s.diasParaVencer > 0),
    };
  },
});

const resumenIngresos = tool({
  description:
    "Ingresos cobrados e inversión por mes (últimos meses) y totales históricos de ganancia y margen, en soles.",
  inputSchema: z.object({}),
  execute: async () => {
    const [mensual, totales] = await Promise.all([
      getMonthlyRevenue(),
      getFinancialSummary(),
    ]);
    return {
      moneda: "PEN",
      meses: mensual.map((m) => ({
        mes: m.month,
        etiqueta: m.label,
        cobrado: m.total,
        inversion: m.inversion,
        ganancia: Math.round((m.total - m.inversion) * 100) / 100,
      })),
      totales,
    };
  },
});

const perfilesLibres = tool({
  description:
    "Cuentas de streaming con perfiles disponibles (total de perfiles menos los asignados). Sin contraseñas.",
  inputSchema: z.object({
    plataforma: z.string().optional(),
  }),
  execute: async ({ plataforma }) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("accounts")
      .select(
        "id, plataforma, correo, total_perfiles, fecha_vencimiento_proveedor, subscriptions(count)",
      )
      .neq("plataforma", "iptv");
    if (error) return { error: "No se pudo leer las cuentas" };
    let cuentas = (data ?? []).map((a) => {
      const usados =
        (a.subscriptions as unknown as { count: number }[])?.[0]?.count ?? 0;
      return {
        id: a.id,
        plataforma: platformLabel(a.plataforma),
        valorPlataforma: a.plataforma,
        correo: a.correo,
        perfilesTotales: a.total_perfiles,
        perfilesUsados: usados,
        perfilesLibres: Math.max(0, (a.total_perfiles ?? 0) - usados),
        venceConProveedor: a.fecha_vencimiento_proveedor,
      };
    });
    if (plataforma) {
      const p = plataforma.toLowerCase();
      cuentas = cuentas.filter(
        (c) =>
          c.valorPlataforma.toLowerCase().includes(p) ||
          c.plataforma.toLowerCase().includes(p),
      );
    }
    return { cuentas: cuentas.filter((c) => c.perfilesLibres > 0) };
  },
});

const redactarWhatsApp = tool({
  description:
    "Prepara mensajes de WhatsApp (recordatorio de vencimiento o aviso de vencida) para una o varias suscripciones. No envía nada: devuelve enlaces que el usuario abre y envía.",
  inputSchema: z.object({
    suscripcionIds: z.array(uuid).min(1).max(30),
  }),
  execute: async ({ suscripcionIds }) => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("subscriptions")
      .select(
        `id, nombre_perfil, fecha_vencimiento, cliente_id, cuenta_id,
        clients (id, nombre_completo, whatsapp), accounts (id, plataforma)`,
      )
      .in("id", suscripcionIds);
    if (error) return { error: "No se pudo preparar los mensajes" };
    const mensajes = (data as unknown as SubscriptionWithDetails[]).map(
      (sub) => {
        const c = (sub.clients ?? {}) as {
          nombre_completo?: string;
          whatsapp?: string | null;
        };
        const vencida = daysUntil(sub.fecha_vencimiento) < 0;
        const texto = vencida
          ? generateExpiryMessage(sub)
          : generateRenewalMessage(sub);
        return {
          suscripcionId: sub.id,
          cliente: c.nombre_completo ?? "Sin nombre",
          tipo: vencida ? "vencida" : "recordatorio",
          texto,
          enlace: c.whatsapp ? getWhatsAppUrl(c.whatsapp, texto) : null,
          sinWhatsApp: !c.whatsapp,
        };
      },
    );
    return { mensajes };
  },
});

/* ---------------------------- Escritura ---------------------------- */

const crearCliente = tool({
  description: "Crea un cliente nuevo.",
  inputSchema: z.object({
    resumen,
    nombre: z.string().min(2).max(120),
    whatsapp: z
      .string()
      .max(30)
      .optional()
      .describe("Con código de país, por ejemplo 51987654321"),
    alias: z.string().max(60).optional(),
    notas: z.string().max(500).optional(),
  }),
  execute: async (input) => {
    const supabase = await createClient();
    const row = {
      nombre_completo: input.nombre.trim(),
      whatsapp: input.whatsapp?.replace(/[^\d+]/g, "") || null,
      alias: input.alias?.trim() || null,
      notas: input.notas?.trim() || null,
    };
    const { data, error } = await supabase
      .from("clients")
      .insert(row)
      .select("id")
      .single();
    if (error) {
      await logAction("crearCliente", input, null, null, error.message);
      return { ok: false, error: "No se pudo crear el cliente" };
    }
    await logAction("crearCliente", input, null, { id: data.id, ...row });
    return { ok: true, clienteId: data.id };
  },
});

const crearSuscripcion = tool({
  description:
    "Crea una suscripción (asigna un perfil de una cuenta a un cliente). Usa perfilesLibres para elegir la cuenta.",
  inputSchema: z.object({
    resumen,
    clienteId: uuid,
    cuentaId: uuid,
    nombrePerfil: z.string().min(1).max(60),
    fechaInicio: fecha.optional().describe("Por defecto hoy"),
    meses: z.number().int().min(1).max(12).default(1),
    precio: z.number().min(0).max(10000).optional(),
  }),
  execute: async (input) => {
    const supabase = await createClient();
    const inicio = input.fechaInicio ?? todayDateOnly();
    const d = new Date(`${inicio}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + input.meses);
    const row = {
      cliente_id: input.clienteId,
      cuenta_id: input.cuentaId,
      nombre_perfil: input.nombrePerfil.trim(),
      fecha_inicio: inicio,
      fecha_vencimiento: d.toISOString().slice(0, 10),
      precio_cobrado: input.precio ?? null,
      estado: "Activo",
    };
    const { data, error } = await supabase
      .from("subscriptions")
      .insert(row)
      .select("id")
      .single();
    if (error) {
      await logAction("crearSuscripcion", input, null, null, error.message);
      return { ok: false, error: "No se pudo crear la suscripción" };
    }
    await logAction("crearSuscripcion", input, null, { id: data.id, ...row });
    return { ok: true, suscripcionId: data.id, vence: row.fecha_vencimiento };
  },
});

const renovarSuscripcion = tool({
  description:
    "Renueva una suscripción N meses a partir de su fecha de vencimiento actual.",
  inputSchema: z.object({
    resumen,
    suscripcionId: uuid,
    meses: z.number().int().min(1).max(12).default(1),
  }),
  execute: async (input) => {
    const result = await renewSubscription(input.suscripcionId, input.meses);
    if (result.error) {
      await logAction("renovarSuscripcion", input, null, null, result.error);
      return { ok: false, error: result.error };
    }
    await logAction("renovarSuscripcion", input, result.previous, {
      fecha_vencimiento: result.newExpiry,
    });
    return { ok: true, nuevoVencimiento: result.newExpiry };
  },
});

const cambiarEstado = tool({
  description:
    "Cambia el estado de una suscripción (por ejemplo, suspenderla).",
  inputSchema: z.object({
    resumen,
    suscripcionId: uuid,
    estado: z.enum(ESTADOS),
  }),
  execute: async (input) => {
    const supabase = await createClient();
    const { data: before } = await supabase
      .from("subscriptions")
      .select("estado")
      .eq("id", input.suscripcionId)
      .maybeSingle();
    const { error } = await supabase
      .from("subscriptions")
      .update({ estado: input.estado, updated_at: new Date().toISOString() })
      .eq("id", input.suscripcionId);
    if (error) {
      await logAction("cambiarEstado", input, before, null, error.message);
      return { ok: false, error: "No se pudo cambiar el estado" };
    }
    await logAction("cambiarEstado", input, before, { estado: input.estado });
    return { ok: true };
  },
});

const eliminarSuscripcion = tool({
  description:
    "Elimina una suscripción de forma permanente. Úsalo solo si el usuario lo pide explícitamente.",
  inputSchema: z.object({
    resumen,
    suscripcionId: uuid,
  }),
  execute: async (input) => {
    const supabase = await createClient();
    const { data: before } = await supabase
      .from("subscriptions")
      .select(
        "id, cliente_id, cuenta_id, nombre_perfil, fecha_inicio, fecha_vencimiento, precio_cobrado, estado",
      )
      .eq("id", input.suscripcionId)
      .maybeSingle();
    const { error } = await supabase
      .from("subscriptions")
      .delete()
      .eq("id", input.suscripcionId);
    if (error) {
      await logAction(
        "eliminarSuscripcion",
        input,
        before,
        null,
        error.message,
      );
      return { ok: false, error: "No se pudo eliminar" };
    }
    await logAction("eliminarSuscripcion", input, before, null);
    return { ok: true };
  },
});

export const assistantTools = {
  buscarClientes,
  buscarSuscripciones,
  verVencimientos,
  resumenIngresos,
  perfilesLibres,
  redactarWhatsApp,
  crearCliente,
  crearSuscripcion,
  renovarSuscripcion,
  cambiarEstado,
  eliminarSuscripcion,
};

export type AssistantTools = typeof assistantTools;

/** Herramientas que cambian datos: siempre piden confirmación al usuario. */
export const WRITE_TOOLS = [
  "crearCliente",
  "crearSuscripcion",
  "renovarSuscripcion",
  "cambiarEstado",
  "eliminarSuscripcion",
] as const;
