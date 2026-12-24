-- ============================================
-- Cierra el acceso público a los datos.
-- La app consulta Supabase solo desde el servidor con SUPABASE_SERVICE_ROLE_KEY,
-- que no depende de RLS. Sin políticas, la clave anon (pública) no ve ni cambia nada.
--
-- Aplicar SOLO después de desplegar la versión que usa la clave de servicio.
-- ============================================

DROP POLICY IF EXISTS "Allow all on accounts" ON public.accounts;
DROP POLICY IF EXISTS "Allow all on clients" ON public.clients;
DROP POLICY IF EXISTS "Allow all on subscriptions" ON public.subscriptions;
DROP POLICY IF EXISTS "Allow all push subscription operations" ON public.push_subscriptions;

REVOKE ALL ON public.accounts, public.clients, public.subscriptions, public.push_subscriptions
  FROM anon, authenticated;
