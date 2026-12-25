"use client";

import { Search, X } from "lucide-react";
import { PLATAFORMAS, PLATAFORMA_IPTV } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface AccountsFilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filterPlataforma: string;
  onPlataformaChange: (v: string) => void;
}

/** Buscador y un selector de plataforma: nada más. */
export function AccountsFilterBar({
  searchQuery,
  onSearchChange,
  filterPlataforma,
  onPlataformaChange,
}: AccountsFilterBarProps) {
  const allPlatforms = [...PLATAFORMAS, PLATAFORMA_IPTV];

  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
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
      <select
        value={filterPlataforma}
        onChange={(e) => onPlataformaChange(e.target.value)}
        aria-label="Plataforma"
        className={cn(
          "h-11 max-w-[40%] rounded-xl bg-secondary px-3 text-[14px] font-medium outline-none focus:ring-4 focus:ring-ring/15",
          filterPlataforma === "all" ? "text-muted-foreground" : "text-primary"
        )}
      >
        <option value="all">Plataforma</option>
        {allPlatforms.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </select>
    </div>
  );
}
