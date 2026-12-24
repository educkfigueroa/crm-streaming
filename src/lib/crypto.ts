import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Cifrado de campos sensibles (contraseñas de cuentas) con AES-256-GCM.
 * Formato guardado: "enc:v1:<iv>:<tag>:<datos>" en base64url.
 * Los valores sin ese prefijo se tratan como texto plano (datos anteriores al cifrado).
 */
const PREFIX = "enc:v1:";

function getKey(): Buffer | null {
  const raw = process.env.DATA_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(PREFIX);
}

export function encryptField(value: string | null): string | null {
  if (value === null || value === "" || isEncrypted(value)) return value;
  const key = getKey();
  if (!key) return value; // sin clave configurada, se guarda como antes
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64url")}:${tag.toString("base64url")}:${data.toString("base64url")}`;
}

export function decryptField(value: string | null): string | null {
  if (!isEncrypted(value)) return value;
  const key = getKey();
  if (!key) return null;
  try {
    const [ivB64, tagB64, dataB64] = value!.slice(PREFIX.length).split(":");
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch (error) {
    console.error("[crypto] No se pudo descifrar un campo:", error);
    return null;
  }
}

/** Descifra la contraseña de una cuenta (o de la cuenta anidada en una suscripción). */
export function decryptAccount<T extends { contraseña?: string | null }>(account: T): T {
  if (!account || !("contraseña" in account)) return account;
  return { ...account, contraseña: decryptField(account.contraseña ?? null) };
}
