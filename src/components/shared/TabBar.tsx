"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/motion";
import { PRIMARY_NAV, isActive, transitionFor } from "./nav";

/**
 * Barra de navegación inferior del celular.
 * - iOS: barra translúcida, ícono + etiqueta, el ícono rebota al activarse.
 * - Android: barra de Material 3 (superficie sólida, indicador en píldora detrás
 *   del ícono, etiquetas de 12 px).
 */
export function TabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal"
      style={{ viewTransitionName: "tab-bar" }}
      className="material-bar hairline-t fixed inset-x-0 bottom-0 z-40 md:hidden android:md-surface-container android:shadow-none"
    >
      <ul
        className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5 android:pt-3"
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
                  "android:gap-1 android:pb-2 android:text-[12px] android:tracking-normal",
                  active ? "text-primary android:text-foreground" : "text-muted-foreground"
                )}
              >
                <span className="relative flex h-7 w-16 items-center justify-center android:h-8">
                  {/* Indicador de Material 3 (solo Android) */}
                  {active && (
                    <motion.span
                      layoutId="md-nav-indicator"
                      transition={spring.layout}
                      aria-hidden
                      className="absolute inset-0 hidden rounded-full bg-primary/20 android:block"
                    />
                  )}
                  <motion.span
                    key={active ? "on" : "off"}
                    initial={active ? { scale: 0.82 } : false}
                    animate={{ scale: 1 }}
                    transition={spring.snappy}
                    className="relative flex"
                  >
                    <item.icon
                      className="h-[22px] w-[22px] android:h-6 android:w-6"
                      strokeWidth={active ? 2.2 : 1.7}
                    />
                  </motion.span>
                </span>
                <span className={cn(active && "android:font-semibold")}>{item.short}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
