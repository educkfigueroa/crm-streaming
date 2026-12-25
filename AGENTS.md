<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# AGENTS.md — CRM STREAMING

- **Uso:** Exclusivo (1 operador). Prioriza velocidad, navegación ágil, bajo consumo de tokens y cambios quirúrgicos.
- **Stack:** Next.js 16 + React 19 + TypeScript, Supabase (`@supabase/ssr`), desplegado en Vercel desde GitHub.
- **Reglas de lectura:** No leer todo el repo de golpe. Ignorar `node_modules/`, `.next/`, `dist/`, `.vercel/` y archivos en conflicto de OneDrive (`*.sync-conflict-*`).
- **Higiene mínima:** Nunca exponer `SUPABASE_SERVICE_ROLE_KEY` en el cliente ni commitear secretos, `.env*` o credenciales maestras de IPTV/streaming.
- **Entidades típicas:** clientes, cuentas maestras, perfiles/slots, vencimientos, renovaciones, estados de pago.
- **Flujo obligatorio:** Plan breve (3–5 líneas) -> Lectura paralela -> Edición quirúrgica -> Verificación de build/lint/deploy.
- **Skills de apoyo:** `.claude/skills/` (`repo-cartographer`, `ux-streaming-ops`, `build-release-guard`).
- **Deploy tras cada cambio:** cada vez que se haga un cambio, se hace commit, push y deploy en Vercel sin preguntar. Antes, pasar lint y build. Si hay migración de Supabase, se aplica antes del deploy.
