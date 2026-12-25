---
name: build-release-guard
description: Valida compilación, tipos, migraciones compatibles y preparación de commit/deploy.
---

1. Ejecuta revisiones de tipos/lint y build local en el directorio del proyecto.
2. Confirma que no haya secretos ni archivos temporales incluidos en el diff.
3. Resume qué probar en Vercel/Supabase y entrega un mensaje de commit conciso.