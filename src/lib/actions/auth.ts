"use server";

import { timingSafeEqual, createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, deleteSession } from "@/lib/session";
import { clearFailures, lockedMinutes, recordFailure } from "@/lib/login-guard";

function samePin(a: string, b: string): boolean {
  // Comparación en tiempo constante (se comparan los hashes para igualar longitudes).
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-real-ip") ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "desconocida"
  );
}

export async function signIn(prevState: unknown, formData: FormData) {
  const PIN = process.env.AUTH_PIN?.trim();
  if (!PIN || !process.env.SESSION_SECRET) {
    console.error("[auth] Falta AUTH_PIN o SESSION_SECRET");
    return { error: "Servicio no configurado. Contacta al administrador." };
  }

  const pin = String(formData.get("pin") ?? "");
  if (!pin) return { error: "Ingresa el PIN de acceso" };
  if (!/^\d{6}$/.test(pin)) return { error: "El PIN debe tener 6 dígitos" };

  const ip = await clientIp();
  const wait = await lockedMinutes(ip);
  if (wait > 0) {
    return { error: `Demasiados intentos. Vuelve a intentar en ${wait} min.` };
  }

  if (!samePin(pin, PIN)) {
    await recordFailure(ip);
    return { error: "PIN incorrecto" };
  }

  await clearFailures(ip);
  if (!(await createSession())) {
    return { error: "Servicio no configurado. Contacta al administrador." };
  }

  redirect("/");
}

export async function signOut() {
  await deleteSession();
  redirect("/login");
}
