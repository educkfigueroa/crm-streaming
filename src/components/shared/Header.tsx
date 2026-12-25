"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Settings } from "lucide-react";
import { useNewSale } from "@/components/sales/NewSale";
import { cn } from "@/lib/utils";
import { ModeToggle } from "@/components/mode-toggle";
import { PushManager } from "@/components/notifications/PushManager";
import { GlobalSearch } from "./GlobalSearch";
import { usePageTitle } from "./PageTitle";
import { SETTINGS_NAV, isActive, transitionFor } from "./nav";

/**
 * Barra superior translúcida. Muestra el título en pequeño cuando el título
 * grande de la página ya salió de la pantalla.
 */
export function Header() {
  const pathname = usePathname();
  const { title, collapsed } = usePageTitle();
  const onSettings = isActive(pathname, SETTINGS_NAV.href);
  const { openSale } = useNewSale();

  return (
    <header
      style={{
        viewTransitionName: "site-header",
        paddingTop: "var(--safe-top, 0px)",
      }}
      className={cn(
        "material-bar sticky top-0 z-30 shrink-0 transition-shadow duration-200",
        collapsed &&
          "hairline-b android:md-surface-container android:shadow-none",
      )}
    >
      <div className="relative flex h-12 items-center justify-end gap-1.5 px-3 sm:h-14 sm:px-6 lg:px-8">
        <span
          aria-hidden={!collapsed}
          className={cn(
            "pointer-events-none absolute left-4 right-auto text-left text-headline text-foreground transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:left-6 lg:left-8",
            collapsed ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
          )}
        >
          {title}
        </span>

        <div className="relative flex items-center gap-1">
          <button
            type="button"
            onClick={() => openSale()}
            aria-label="Nueva venta"
            className="pressable flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground md:hidden"
          >
            <Plus className="h-5 w-5" strokeWidth={2.4} />
          </button>
          <GlobalSearch />
          <PushManager />
          <ModeToggle />
          <Link
            href={SETTINGS_NAV.href}
            transitionTypes={transitionFor(pathname, SETTINGS_NAV.href)}
            aria-label="Configuración"
            aria-current={onSettings ? "page" : undefined}
            className={cn(
              "pressable flex h-9 w-9 items-center justify-center rounded-full md:hidden",
              onSettings
                ? "bg-primary/15 text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Settings className="h-5 w-5" strokeWidth={1.8} />
          </Link>
        </div>
      </div>
    </header>
  );
}
