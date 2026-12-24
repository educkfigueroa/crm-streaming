-- ============================================
-- Contador de intentos fallidos del PIN
-- Solo accesible desde el servidor (clave de servicio): RLS sin políticas.
-- ============================================

CREATE TABLE IF NOT EXISTS public.login_attempts (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ
);

ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.login_attempts FROM anon, authenticated;
