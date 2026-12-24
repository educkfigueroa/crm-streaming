import "server-only";

import { cache } from "react";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { requireSession } from "@/lib/session";

/**
 * Toda la app consulta Supabase desde el servidor con la clave de servicio.
 * La base de datos no tiene políticas públicas: la clave anon (pública) no accede a nada.
 *
 * Mientras SUPABASE_SERVICE_ROLE_KEY no esté configurada se usa la clave anon,
 * para no romper la app durante la transición.
 */
function makeClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceKey) {
    console.warn("[supabase] SUPABASE_SERVICE_ROLE_KEY no está configurada; usando la clave anon.");
  }
  return createSupabaseClient(url, serviceKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const getAdminClient = cache(makeClient);

/**
 * Cliente para acciones de la app: exige una sesión firmada válida.
 * Lanza UnauthorizedError si no la hay.
 */
export const createClient = cache(async () => {
  await requireSession();
  return getAdminClient();
});

/**
 * Cliente sin comprobación de sesión. Solo para código que ya autenticó la petición
 * por otra vía (rutas protegidas con CRON_SECRET, login).
 */
export function createAdminClient() {
  return getAdminClient();
}

export type SupabaseServerClient = ReturnType<typeof makeClient>;
