import { BarChart3, CalendarCheck, FileText, Settings, Tv, Users, type LucideIcon } from "lucide-react";

export interface NavItem {
  name: string;
  /** Nombre corto para la barra de pestañas del celular. */
  short: string;
  href: string;
  icon: LucideIcon;
}

/** Pestañas principales (barra inferior en el celular, barra lateral en la computadora). */
export const PRIMARY_NAV: NavItem[] = [
  { name: "Hoy", short: "Hoy", href: "/", icon: CalendarCheck },
  { name: "Clientes", short: "Clientes", href: "/clientes", icon: Users },
  { name: "Cuentas", short: "Cuentas", href: "/cuentas", icon: Tv },
];

const SUBSCRIPTIONS_NAV: NavItem = {
  name: "Todas las suscripciones",
  short: "Suscripciones",
  href: "/suscripciones",
  icon: FileText,
};

/** Secciones de consulta (barra lateral en escritorio; enlaces desde "Hoy" en el celular). */
export const SECONDARY_NAV: NavItem[] = [
  { name: "Estadísticas", short: "Estadísticas", href: "/estadisticas", icon: BarChart3 },
  SUBSCRIPTIONS_NAV,
];

/** Pestañas de la barra inferior del celular: principales + todas las suscripciones. */
export const MOBILE_TABS: NavItem[] = [...PRIMARY_NAV, SUBSCRIPTIONS_NAV];

export const SETTINGS_NAV: NavItem = {
  name: "Configuración",
  short: "Ajustes",
  href: "/configuracion",
  icon: Settings,
};

const ORDER = [...PRIMARY_NAV, ...SECONDARY_NAV, SETTINGS_NAV].map((i) => i.href);

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Dirección de la transición según el orden de las pestañas. */
export function transitionFor(from: string, to: string): string[] {
  const a = ORDER.findIndex((h) => isActive(from, h));
  const b = ORDER.indexOf(to);
  if (a === -1 || b === -1 || a === b) return [];
  return [b > a ? "nav-forward" : "nav-back"];
}
