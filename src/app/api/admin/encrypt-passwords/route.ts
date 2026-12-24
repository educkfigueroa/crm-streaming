import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { encryptField, isEncrypted } from "@/lib/crypto";

/**
 * Cifra las contraseñas de cuentas que aún están en texto plano.
 * Se ejecuta una sola vez tras configurar DATA_ENCRYPTION_KEY. Protegida con CRON_SECRET.
 */
export async function POST(request: Request) {
  const CRON_SECRET = process.env.CRON_SECRET;
  if (!CRON_SECRET || request.headers.get("authorization") !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.DATA_ENCRYPTION_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "Faltan DATA_ENCRYPTION_KEY o SUPABASE_SERVICE_ROLE_KEY" }, { status: 412 });
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase.from("accounts").select("*");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let updated = 0;
  let skipped = 0;
  for (const row of data ?? []) {
    const value = row.contraseña as string | null;
    if (!value || isEncrypted(value)) {
      skipped++;
      continue;
    }
    const encrypted = encryptField(value);
    if (!isEncrypted(encrypted)) continue;
    const { error: upErr } = await supabase
      .from("accounts")
      .update({ contraseña: encrypted })
      .eq("id", row.id);
    if (upErr) return NextResponse.json({ error: upErr.message, updated }, { status: 500 });
    updated++;
  }

  return NextResponse.json({ success: true, updated, skipped });
}
