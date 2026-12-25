import "server-only";

import { createAdminClient } from "@/lib/supabase/server";

/**
 * Límite de intentos del PIN, guardado en Supabase (tabla login_attempts)
 * para que funcione entre las instancias serverless de Vercel.
 *
 * - 5 intentos fallidos por IP en 15 minutos → bloqueo de 15 minutos.
 * - 20 intentos fallidos en total en 1 hora → bloqueo global de 1 hora.
 */
const IP_MAX = 5;
const IP_WINDOW_MS = 15 * 60 * 1000;
const GLOBAL_MAX = 20;
const GLOBAL_WINDOW_MS = 60 * 60 * 1000;
const GLOBAL_KEY = "global";

interface AttemptRow {
  key: string;
  count: number;
  window_start: string;
  locked_until: string | null;
}

async function readRowOnce(key: string): Promise<AttemptRow | null> {
  const { data, error } = await createAdminClient()
    .from("login_attempts")
    .select("key, count, window_start, locked_until")
    .eq("key", key)
    .maybeSingle();
  if (error) throw error;
  return data as AttemptRow | null;
}

/**
 * Lee el contador con un reintento: Supabase a veces rechaza la primera llamada
 * por un desfase de reloj de un segundo ("JWT issued at future").
 */
async function readRow(key: string): Promise<AttemptRow | null> {
  try {
    return await readRowOnce(key);
  } catch {
    await new Promise((r) => setTimeout(r, 1200));
    return readRowOnce(key);
  }
}

/** Minutos que faltan de bloqueo, o 0 si se puede intentar. */
export async function lockedMinutes(ip: string): Promise<number> {
  try {
    const now = Date.now();
    const rows = await Promise.all([readRow(`ip:${ip}`), readRow(GLOBAL_KEY)]);
    let until = 0;
    for (const row of rows) {
      if (row?.locked_until) until = Math.max(until, Date.parse(row.locked_until));
    }
    return until > now ? Math.ceil((until - now) / 60000) : 0;
  } catch (error) {
    // Si la tabla no está disponible no bloqueamos al dueño, pero queda registrado.
    console.error("[login-guard] No se pudo leer el contador:", error);
    return 0;
  }
}

async function bump(key: string, max: number, windowMs: number): Promise<void> {
  const now = Date.now();
  const row = await readRow(key);
  const fresh = !row || now - Date.parse(row.window_start) > windowMs;
  const count = fresh ? 1 : row!.count + 1;
  const lockedUntil = count >= max ? new Date(now + windowMs).toISOString() : null;
  const { error } = await createAdminClient()
    .from("login_attempts")
    .upsert({
      key,
      count,
      window_start: fresh ? new Date(now).toISOString() : row!.window_start,
      locked_until: lockedUntil,
    });
  if (error) throw error;
}

export async function recordFailure(ip: string): Promise<void> {
  try {
    await Promise.all([
      bump(`ip:${ip}`, IP_MAX, IP_WINDOW_MS),
      bump(GLOBAL_KEY, GLOBAL_MAX, GLOBAL_WINDOW_MS),
    ]);
  } catch (error) {
    console.error("[login-guard] No se pudo registrar el intento:", error);
  }
}

export async function clearFailures(ip: string): Promise<void> {
  try {
    await createAdminClient().from("login_attempts").delete().eq("key", `ip:${ip}`);
  } catch (error) {
    console.error("[login-guard] No se pudo limpiar el contador:", error);
  }
}
