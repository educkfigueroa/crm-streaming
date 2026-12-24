"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/motion";
import { PRIMARY_NAV, isActive, transitionFor } from "./nav";

/** Barra de pestañas inferior para el celular, translúcida como en iOS. */
export function TabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal"
      style={{ viewTransitionName: "tab-bar" }}
      className="material-bar hairline-t fixed inset-x-0 bottom-0 z-40 md:hidden"
    >
      <ul
        className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5"
        style={{ paddingBottom: "calc(0.375rem + var(--safe-bottom, 0px))" }}
      >
        {PRIMARY_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                transitionTypes={transitionFor(pathname, item.href)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "pressable flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10.5px] font-medium tracking-tight",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <motion.span
                  key={active ? "on" : "off"}
                  initial={active ? { scale: 0.82 } : false}
                  animate={{ scale: 1 }}
                  transition={spring.snappy}
                  className="flex"
                >
                  <item.icon
                    className="h-[22px] w-[22px]"
                    strokeWidth={active ? 2.2 : 1.7}
                  />
                </motion.span>
                <span>{item.short}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
