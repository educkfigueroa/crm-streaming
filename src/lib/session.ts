import "server-only";

import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "crm_session";
const SESSION_DAYS = 30;

function getKey(): Uint8Array | null {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) return null;
  return new TextEncoder().encode(secret);
}

/** Firma un token de sesión. Devuelve null si falta SESSION_SECRET. */
export async function signSession(): Promise<string | null> {
  const key = getKey();
  if (!key) return null;
  return new SignJWT({ sub: "owner" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(key);
}

/** Verifica un token de sesión. Cualquier error (firma, expiración, formato) = no válido. */
export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  const key = getKey();
  if (!key || !token) return false;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return payload.sub === "owner";
  } catch {
    return false;
  }
}

export async function createSession(): Promise<boolean> {
  const token = await signSession();
  if (!token) return false;
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  });
  return true;
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function hasValidSession(): Promise<boolean> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
}

export class UnauthorizedError extends Error {
  constructor() {
    super("No autorizado");
    this.name = "UnauthorizedError";
  }
}

/** Lanza UnauthorizedError si no hay una sesión firmada válida. */
export async function requireSession(): Promise<void> {
  if (!(await hasValidSession())) throw new UnauthorizedError();
}
