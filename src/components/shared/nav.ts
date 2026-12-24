import { CalendarCheck, FileText, Settings, Tv, Users, type LucideIcon } from "lucide-react";

export interface NavItem {
  name: string;
  /** Nombre corto para la barra de pestañas del celular. */
  short: string;
  href: string;
  icon: LucideIcon;
}

/** Pestañas principales (barra inferior en el celular, barra lateral en la computadora). */
export const PRIMARY_NAV: NavItem[] = [
  { name: "Inicio", short: "Inicio", href: "/", icon: CalendarCheck },
  { name: "Suscripciones", short: "Suscripciones", href: "/suscripciones", icon: FileText },
  { name: "Clientes", short: "Clientes", href: "/clientes", icon: Users },
  { name: "Cuentas", short: "Cuentas", href: "/cuentas", icon: Tv },
];

export const SETTINGS_NAV: NavItem = {
  name: "Configuración",
  short: "Ajustes",
  href: "/configuracion",
  icon: Settings,
};

const ORDER = [...PRIMARY_NAV, SETTINGS_NAV].map((i) => i.href);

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
