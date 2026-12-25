"use client";

import { Search, X } from "lucide-react";
import { getPlataformaByValue } from "@/lib/constants";
import { haptic } from "@/lib/platform";
import { cn } from "@/lib/utils";

interface AccountsFilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filterPlataforma: string;
  onPlataformaChange: (v: string) => void;
  /** Plataformas que tienen al menos una cuenta, con su cantidad. */
  available?: { value: string; count: number }[];
}

/** Buscador y una fila de botones con tus plataformas: un toque y filtra. */
export function AccountsFilterBar({
  searchQuery,
  onSearchChange,
  filterPlataforma,
  onPlataformaChange,
  available = [],
}: AccountsFilterBarProps) {
  const chips = [{ value: "all", label: "Todas", count: available.reduce((n, a) => n + a.count, 0) }].concat(
    available.map((a) => ({ value: a.value, label: getPlataformaByValue(a.value)?.label ?? a.value, count: a.count }))
  );

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar por correo o plataforma"
          className="h-11 w-full rounded-xl bg-secondary pr-10 pl-10 text-[15px] text-foreground outline-none placeholder:text-muted-foreground focus:bg-card focus:ring-4 focus:ring-ring/15"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Borrar búsqueda"
            className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {chips.length > 2 && (
        <div
          role="radiogroup"
          aria-label="Plataforma"
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {chips.map((c) => {
            const active = filterPlataforma === c.value;
            return (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  haptic();
                  onPlataformaChange(c.value);
                }}
                className={cn(
                  "pressable flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition-colors",
                  active ? "bg-foreground text-background" : "bg-secondary text-foreground"
                )}
              >
                {c.label}
                <span className={cn("tabular-nums", active ? "opacity-70" : "text-muted-foreground")}>{c.count}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
