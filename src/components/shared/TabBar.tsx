"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/motion";
import { MOBILE_TABS, isActive, transitionFor } from "./nav";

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
        className="mx-auto grid max-w-md grid-cols-4 px-1 pt-1 android:pt-2"
        style={{ paddingBottom: "calc(0.25rem + var(--safe-bottom, 0px))" }}
      >
        {MOBILE_TABS.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                transitionTypes={transitionFor(pathname, item.href)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "pressable flex flex-col items-center justify-center gap-px rounded-xl py-0.5 text-xs font-medium",
                  "android:gap-0.5 android:text-xs android:tracking-normal",
                  active ? "text-primary android:text-foreground" : "text-muted-foreground"
                )}
              >
                <span className="relative flex h-6 w-12 items-center justify-center android:h-7 android:w-14">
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
                      className="h-5 w-5 android:h-5 android:w-5"
                      strokeWidth={active ? 2.2 : 1.7}
                    />
                  </motion.span>
                </span>
                <span className={cn("max-w-full truncate", active && "android:font-semibold")}>
                  {item.short}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
