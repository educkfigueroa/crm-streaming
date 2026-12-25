import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// Tamaños de texto propios (escala de iOS en globals.css): sin esto, tailwind-merge
// los confundía con colores y los descartaba al combinarlos con text-<color>.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": ["text-large-title", "text-title-2", "text-headline", "text-footnote"],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// --- Shared utilities (used across server actions and components) ---

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUUID(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

// --- Date helpers ---
// "YYYY-MM-DD" strings (DATE columns de Supabase) se parsean como medianoche
// local; usando `new Date(value)` se interpretan como UTC y en zonas al oeste
// de UTC muestran/computan el día anterior.

export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

export function formatDateOnly(
  value: string,
  locale: string = "es-PE",
  options?: Intl.DateTimeFormatOptions
): string {
  return parseDateOnly(value).toLocaleDateString(locale, options);
}

/** Zona horaria del negocio. El servidor de Vercel corre en UTC, así que se fija aquí. */
export const APP_TIME_ZONE = "America/Lima";

/** Fecha de hoy (YYYY-MM-DD) en la zona horaria del negocio, igual en servidor y navegador. */
export function todayDateOnly(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Suma días a una fecha YYYY-MM-DD. */
export function addDaysDateOnly(value: string, days: number): string {
  const d = new Date(`${value}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Días entre hoy y la fecha (negativo si ya pasó). */
export function daysUntil(fecha: string): number {
  const a = Date.parse(`${todayDateOnly()}T00:00:00Z`);
  const b = Date.parse(`${fecha}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function calcularEstado(fechaVencimiento: string): string {
  const diffDays = daysUntil(fechaVencimiento);
  if (diffDays <= 0) return "Vencido";
  if (diffDays <= 7) return "Por Vencer";
  return "Activo";
}
