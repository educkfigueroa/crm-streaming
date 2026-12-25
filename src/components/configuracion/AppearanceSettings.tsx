"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import {
  THEMES,
  DEFAULT_THEME_ID,
  applyThemeVars,
  getTheme,
  loadThemeId,
  saveThemeId,
} from "@/lib/themes";
import { cn } from "@/lib/utils";

const MODES = [
  { id: "light", label: "Claro", icon: Sun },
  { id: "dark", label: "Oscuro", icon: Moon },
  { id: "system", label: "Automático", icon: Monitor },
] as const;

/** Solo los colores de acento sobre la base Apple (las demás paletas siguen funcionando si ya estaban elegidas). */
const ACCENTS = THEMES.filter((t) => t.group === "Apple");

/**
 * Apariencia en dos decisiones, como en Ajustes de iPhone:
 * modo (claro, oscuro o automático) y color de acento.
 */
export function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  // El tema solo se conoce en el navegador: hasta hidratar no marcamos ninguna opción.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [paletteId, setPaletteId] = useState<string>(() =>
    typeof window === "undefined" ? DEFAULT_THEME_ID : loadThemeId()
  );

  useEffect(() => {
    applyThemeVars(document.documentElement, getTheme(loadThemeId()));
  }, []);

  const pickPalette = (id: string) => {
    setPaletteId(id);
    saveThemeId(id);
    applyThemeVars(document.documentElement, getTheme(id));
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-footnote font-medium text-muted-foreground">Modo</p>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1" role="radiogroup" aria-label="Apariencia">
          {MODES.map((m) => {
            const active = mounted && theme === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(m.id)}
                className={cn(
                  "flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors",
                  active ? "bg-card text-foreground shadow-card" : "text-muted-foreground"
                )}
              >
                <m.icon className="h-4 w-4" strokeWidth={1.9} />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-footnote font-medium text-muted-foreground">Color de acento</p>
        <div className="flex flex-wrap gap-4" role="radiogroup" aria-label="Color de acento">
          {ACCENTS.map((t) => {
            const active = mounted && paletteId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={t.id === "apple" ? "Verde" : t.name}
                onClick={() => pickPalette(t.id)}
                className="group flex flex-col items-center gap-1.5"
              >
                <span
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-full transition-transform duration-200 group-active:scale-90",
                    active && "ring-2 ring-offset-2 ring-offset-card"
                  )}
                  style={{ background: t.accent, ["--tw-ring-color" as string]: t.accent }}
                >
                  {active && <Check className="h-5 w-5 text-white" strokeWidth={3} />}
                </span>
                <span className={cn("text-[12px]", active ? "font-semibold text-foreground" : "text-muted-foreground")}>
                  {t.id === "apple" ? "Verde" : t.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
