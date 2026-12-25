"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { LogOut, Plus } from "lucide-react";
import { useNewSale } from "@/components/sales/NewSale";
import { motion } from "motion/react";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { signOut } from "@/lib/actions/auth";
import {
  PRIMARY_NAV,
  SECONDARY_NAV,
  SETTINGS_NAV,
  isActive,
  transitionFor,
  type NavItem,
} from "./nav";

function SidebarLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item.href);
  return (
    <Link
      href={item.href}
      transitionTypes={transitionFor(pathname, item.href)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-3 rounded-lg px-2.5 py-1.5 text-[13.5px] font-medium transition-colors duration-150",
        active
          ? "text-primary-foreground"
          : "text-foreground/80 hover:bg-foreground/5 hover:text-foreground",
      )}
    >
      {active && (
        // El fondo de la pestaña activa se desliza de una a otra.
        <motion.span
          layoutId="sidebar-active"
          transition={spring.layout}
          className="absolute inset-0 rounded-lg bg-primary"
          aria-hidden
        />
      )}
      <item.icon
        className={cn(
          "relative h-[18px] w-[18px]",
          active ? "" : "text-primary",
        )}
        strokeWidth={1.8}
      />
      <span className="relative">{item.name}</span>
    </Link>
  );
}

/** Barra lateral translúcida para la computadora (estilo macOS). */
export function Sidebar() {
  const pathname = usePathname();
  const { openSale } = useNewSale();

  return (
    <aside
      className="material-thin hidden h-full w-60 shrink-0 flex-col border-r border-border/60 md:flex"
      style={{ paddingTop: "var(--safe-top, 0px)" }}
    >
      <div className="flex h-14 items-center gap-2.5 px-4">
        <Image
          src="/gstreaming.png"
          alt=""
          width={26}
          height={26}
          className="rounded-md"
        />
        <span className="text-[15px] font-semibold tracking-tight text-foreground">
          CRM Streaming
        </span>
      </div>

      <div className="px-2.5 pt-1 pb-3">
        <button
          type="button"
          onClick={() => openSale()}
          className="pressable flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-primary text-[13.5px] font-semibold text-primary-foreground"
        >
          <Plus className="h-4 w-4" strokeWidth={2.4} />
          Nueva venta
        </button>
      </div>

      <nav
        aria-label="Navegación principal"
        className="flex-1 space-y-0.5 px-2.5 py-1"
      >
        {PRIMARY_NAV.map((item) => (
          <SidebarLink key={item.href} item={item} pathname={pathname} />
        ))}
        <p className="px-2.5 pt-5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Consultar
        </p>
        {SECONDARY_NAV.map((item) => (
          <SidebarLink key={item.href} item={item} pathname={pathname} />
        ))}
      </nav>

      <div className="space-y-0.5 px-2.5 pb-3">
        <SidebarLink item={SETTINGS_NAV} pathname={pathname} />
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-[13.5px] font-medium text-foreground/70 transition-colors duration-150 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
          >
            <LogOut className="h-[18px] w-[18px]" strokeWidth={1.8} />
            Cerrar sesión
          </button>
        </form>
      </div>
    </aside>
  );
}
