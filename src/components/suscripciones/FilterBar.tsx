"use client";

import type { ReactNode } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface FilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filterEstado: string;
  onEstadoChange: (v: string) => void;
  filterPlataforma?: string;
  onPlataformaChange?: (v: string) => void;
  plataformas?: Array<{ value: string; label: string }>;
  footer?: ReactNode;
}

const ESTADOS = [
  { value: "all", label: "Todas" },
  { value: "Activo", label: "Activas" },
  { value: "Por Vencer", label: "Por vencer" },
  { value: "Vencido", label: "Vencidas" },
] as const;

/**
 * Filtros mínimos: un buscador y un control segmentado de estado.
 * La plataforma queda como un selector discreto al lado (opcional).
 */
export function FilterBar({
  searchQuery,
  onSearchChange,
  filterEstado,
  onEstadoChange,
  filterPlataforma = "all",
  onPlataformaChange,
  plataformas = [],
  footer,
}: FilterBarProps) {
  return (
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar perfil, cliente o plataforma"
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
        {plataformas.length > 0 && (
          <select
            value={filterPlataforma}
            onChange={(e) => onPlataformaChange?.(e.target.value)}
            aria-label="Plataforma"
            className={cn(
              "h-11 max-w-[40%] rounded-xl bg-secondary px-3 text-[14px] font-medium outline-none focus:ring-4 focus:ring-ring/15",
              filterPlataforma === "all" ? "text-muted-foreground" : "text-primary"
            )}
          >
            <option value="all">Plataforma</option>
            {plataformas.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1 rounded-xl bg-secondary p-1" role="radiogroup" aria-label="Estado">
        {ESTADOS.map((e) => {
          const active = filterEstado === e.value;
          return (
            <button
              key={e.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onEstadoChange(e.value)}
              className={cn(
                "h-9 rounded-lg text-[13px] font-semibold transition-colors",
                active ? "bg-card text-foreground shadow-card" : "text-muted-foreground"
              )}
            >
              {e.label}
            </button>
          );
        })}
      </div>

      {footer && <div className="px-1">{footer}</div>}
    </div>
  );
}
