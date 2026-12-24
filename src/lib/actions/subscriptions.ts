"use server";

import { createClient } from "@/lib/supabase/server";
import { decryptAccount } from "@/lib/crypto";
import type { Subscription, SubscriptionWithDetails } from "@/types";
import { sendExpirationNotification } from "@/lib/push-jobs";
import { calcularEstado, isUUID, parseDateOnly, todayDateOnly } from "@/lib/utils";

function addOneMonth(dateStr: string): string {
  const date = parseDateOnly(dateStr);
  date.setMonth(date.getMonth() + 1);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export async function getSubscriptions(): Promise<SubscriptionWithDetails[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("subscriptions")
    .select(`
      *,
      clients (id, nombre_completo, whatsapp),
      accounts (id, plataforma, correo, usuario_xtream, total_perfiles, contraseña, servidor_xtream, url_server)
    `)
    .order("fecha_vencimiento", { ascending: true });

  if (error) {
    console.error("Error fetching subscriptions:", error);
    return [];
  }

  const enriched = (data as unknown as SubscriptionWithDetails[]).map((sub) => ({
    ...sub,
    accounts: sub.accounts ? decryptAccount(sub.accounts) : sub.accounts,
    estadoCalculado: calcularEstado(sub.fecha_vencimiento),
  }));

  return enriched;
}

export async function getSubscription(id: string): Promise<SubscriptionWithDetails | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("subscriptions")
    .select(`
      *,
      clients (id, nombre_completo, whatsapp),
      accounts (id, plataforma, correo, usuario_xtream, total_perfiles, contraseña, servidor_xtream, url_server)
    `)
    .eq("id", id)
    .single();

  if (error) {
    console.error("Error fetching subscription:", error);
    return null;
  }

  const sub = data as unknown as SubscriptionWithDetails;
  return { ...sub, accounts: sub.accounts ? decryptAccount(sub.accounts) : sub.accounts };
}

export async function createSubscription(
  prevState: unknown,
  formData: FormData
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient();

  const clienteId = formData.get("cliente_id") as string;
  const cuentaId = formData.get("cuenta_id") as string;
  const nombrePerfil = formData.get("nombre_perfil") as string;
  const pinPerfil = formData.get("pin_perfil") as string || null;
  const fechaInicio = formData.get("fecha_inicio") as string || todayDateOnly();
  const fechaVencimiento = formData.get("fecha_vencimiento") as string || addOneMonth(fechaInicio);
  const precioCobrado = parseFloat(formData.get("precio_cobrado") as string) || null;
  const estado = calcularEstado(fechaVencimiento);

  if (!clienteId || !cuentaId || !nombrePerfil) {
    return { error: "Todos los campos obligatorios deben ser completados" };
  }

  if (isUUID(nombrePerfil)) {
    return { error: "El nombre del perfil no puede ser un ID" };
  }

  const { error } = await supabase.from("subscriptions").insert({
    cliente_id: clienteId,
    cuenta_id: cuentaId,
    nombre_perfil: nombrePerfil,
    pin_perfil: pinPerfil,
    fecha_inicio: fechaInicio,
    fecha_vencimiento: fechaVencimiento,
    precio_cobrado: precioCobrado,
    estado,
  });

  if (error) {
    console.error("Error creating subscription:", error);
    return { error: "Error al crear la suscripción" };
  }

  const vencimiento = parseDateOnly(fechaVencimiento);
  const hoy = new Date();
  const diffDays = Math.round((vencimiento.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 2) {
    const { data: client } = await supabase
      .from("clients").select("nombre_completo, alias").eq("id", clienteId).single();
    const { data: account } = await supabase
      .from("accounts").select("plataforma").eq("id", cuentaId).single();
    if (client && account) {
      sendExpirationNotification(
        client.alias || client.nombre_completo,
        account.plataforma,
        fechaVencimiento,
        diffDays
      );
    }
  }

  return { success: true };
}

export async function updateSubscription(
  id: string,
  prevState: unknown,
  formData: FormData
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient();

  const clienteId = formData.get("cliente_id") as string;
  const cuentaId = formData.get("cuenta_id") as string;
  const nombrePerfil = formData.get("nombre_perfil") as string;
  const pinPerfil = formData.get("pin_perfil") as string || null;
  const fechaInicio = formData.get("fecha_inicio") as string;
  const fechaVencimiento = formData.get("fecha_vencimiento") as string || addOneMonth(fechaInicio);
  const precioCobrado = parseFloat(formData.get("precio_cobrado") as string) || null;
  const estado = formData.get("estado") as string;

  if (!clienteId || !cuentaId || !nombrePerfil || !estado) {
    return { error: "Todos los campos obligatorios deben ser completados" };
  }

  if (isUUID(nombrePerfil)) {
    return { error: "El nombre del perfil no puede ser un ID" };
  }

  const { error } = await supabase
    .from("subscriptions")
    .update({
      cliente_id: clienteId,
      cuenta_id: cuentaId,
      nombre_perfil: nombrePerfil,
      pin_perfil: pinPerfil,
      fecha_inicio: fechaInicio,
      fecha_vencimiento: fechaVencimiento,
      precio_cobrado: precioCobrado,
      estado,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    console.error("Error updating subscription:", error);
    return { error: "Error al actualizar la suscripción" };
  }

  return { success: true };
}

export async function renewSubscription(
  id: string,
  months: number = 1
): Promise<{
  error?: string;
  success?: boolean;
  newExpiry?: string;
  previous?: RenewalSnapshot;
}> {
  const supabase = await createClient();

  const today = todayDateOnly();

  const { data: currentSub } = await supabase
    .from("subscriptions")
    .select("fecha_inicio, fecha_vencimiento, estado")
    .eq("id", id)
    .single();

  const baseDate = currentSub?.fecha_vencimiento || today;
  const newStart = baseDate;
  const newDate = parseDateOnly(baseDate);
  newDate.setMonth(newDate.getMonth() + months);
  const newExpiry = `${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, "0")}-${String(newDate.getDate()).padStart(2, "0")}`;

  const { error } = await supabase
    .from("subscriptions")
    .update({
      fecha_inicio: newStart,
      fecha_vencimiento: newExpiry,
      estado: "Activo",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    console.error("Error renewing subscription:", error);
    return { error: "Error al renovar la suscripción" };
  }

  return {
    success: true,
    newExpiry,
    previous: currentSub
      ? {
          fecha_inicio: currentSub.fecha_inicio,
          fecha_vencimiento: currentSub.fecha_vencimiento,
          estado: currentSub.estado,
        }
      : undefined,
  };
}

export interface RenewalSnapshot {
  fecha_inicio: string;
  fecha_vencimiento: string;
  estado: string;
}

/** Deshace una renovación devolviendo las fechas y el estado anteriores. */
export async function undoRenewal(
  id: string,
  previous: RenewalSnapshot
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient();
  const valid = /^\d{4}-\d{2}-\d{2}$/;
  if (!valid.test(previous.fecha_inicio) || !valid.test(previous.fecha_vencimiento)) {
    return { error: "Datos inválidos" };
  }
  const { error } = await supabase
    .from("subscriptions")
    .update({
      fecha_inicio: previous.fecha_inicio,
      fecha_vencimiento: previous.fecha_vencimiento,
      estado: previous.estado,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) {
    console.error("Error undoing renewal:", error);
    return { error: "No se pudo deshacer la renovación" };
  }
  return { success: true };
}

export async function deleteSubscription(
  id: string
): Promise<{ error?: string; success?: boolean }> {
  const supabase = await createClient();

  const { error } = await supabase.from("subscriptions").delete().eq("id", id);

  if (error) {
    console.error("Error deleting subscription:", error);
    return { error: "Error al eliminar la suscripción" };
  }

  return { success: true };
}

/**
 * Precio sugerido para un perfil nuevo: el último que pagó este cliente por la misma
 * plataforma; si no hay, el último cobrado en esa cuenta.
 */
export async function getSuggestedPrice(
  clienteId: string,
  cuentaId: string
): Promise<number | null> {
  if (!isUUID(cuentaId)) return null;
  const supabase = await createClient();

  const { data: cuenta } = await supabase
    .from("accounts")
    .select("plataforma")
    .eq("id", cuentaId)
    .maybeSingle();

  if (cuenta && isUUID(clienteId)) {
    const { data } = await supabase
      .from("subscriptions")
      .select("precio_cobrado, accounts!inner(plataforma)")
      .eq("cliente_id", clienteId)
      .eq("accounts.plataforma", cuenta.plataforma)
      .not("precio_cobrado", "is", null)
      .order("updated_at", { ascending: false })
      .limit(1);
    const price = data?.[0]?.precio_cobrado;
    if (price != null) return Number(price);
  }

  const { data } = await supabase
    .from("subscriptions")
    .select("precio_cobrado")
    .eq("cuenta_id", cuentaId)
    .not("precio_cobrado", "is", null)
    .order("updated_at", { ascending: false })
    .limit(1);
  const price = data?.[0]?.precio_cobrado;
  return price != null ? Number(price) : null;
}
