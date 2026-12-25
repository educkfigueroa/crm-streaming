"use client";

import { useEffect, useMemo, useState } from "react";
import { DATA_CHANGED_EVENT, useQuickView } from "@/components/sheets/QuickView";
import { ChevronRight, Download, Search, UserPlus, X } from "lucide-react";
import { ClientForm } from "@/components/clientes/ClientForm";
import { getClientsOverview, type ClientOverview } from "@/lib/actions/sales";
import { PageTitle } from "@/components/shared/PageTitle";
import { Reveal } from "@/components/motion/Reveal";
import { cachedFetch, invalidate, peek } from "@/lib/client-cache";
import { daysUntil, formatDateOnly } from "@/lib/utils";
import { cn } from "@/lib/utils";

const KEY = "clients-overview";
type Filter = "todos" | "renovar" | "sin";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "renovar", label: "Por renovar" },
  { id: "sin", label: "Sin perfiles" },
];

function status(c: ClientOverview): { text: string; tone: string } | null {
  if (!c.proximo) return null;
  const d = daysUntil(c.proximo);
  if (d < 0) return { text: "Vencido", tone: "bg-red-500/12 text-red-600 dark:text-red-400" };
  if (d === 0) return { text: "Hoy", tone: "bg-red-500/12 text-red-600 dark:text-red-400" };
  if (d <= 7) return { text: `${d} d`, tone: "bg-amber-500/12 text-amber-700 dark:text-amber-400" };
  return null;
}

function subline(c: ClientOverview): string {
  if (c.perfiles === 0) return "Sin perfiles activos";
  const n = `${c.perfiles} ${c.perfiles === 1 ? "perfil" : "perfiles"}`;
  if (!c.proximo) return n;
  return `${n} · vence el ${formatDateOnly(c.proximo, "es-PE", { day: "numeric", month: "short" })}`;
}

/**
 * Clientes como lista agrupada por letra (estilo Contactos): buscador, tres filtros
 * y el estado de renovación a la vista. Tocar un cliente abre su ficha.
 */
export default function ClientesPage() {
  const [clients, setClients] = useState<ClientOverview[]>(() => peek<ClientOverview[]>(KEY) ?? []);
  const [loading, setLoading] = useState(() => !peek(KEY));
  const [formOpen, setFormOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("todos");
  const { openClient } = useQuickView();

  const load = () =>
    cachedFetch(KEY, getClientsOverview).then((data) => {
      setClients(data);
      setLoading(false);
    });

  useEffect(() => {
    let cancelled = false;
    cachedFetch(KEY, getClientsOverview).then((data) => {
      if (cancelled) return;
      setClients(data);
      setLoading(false);
    });
    // Si se edita algo desde una tarjeta, recargar la lista.
    const onChanged = () =>
      cachedFetch(KEY, getClientsOverview).then((data) => !cancelled && setClients(data));
    window.addEventListener(DATA_CHANGED_EVENT, onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(DATA_CHANGED_EVENT, onChanged);
    };
  }, []);

  const counts = useMemo(
    () => ({
      renovar: clients.filter((c) => c.proximo && daysUntil(c.proximo) <= 7).length,
      sin: clients.filter((c) => c.perfiles === 0).length,
    }),
    [clients]
  );

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = clients.filter((c) => {
      if (filter === "renovar" && !(c.proximo && daysUntil(c.proximo) <= 7)) return false;
      if (filter === "sin" && c.perfiles !== 0) return false;
      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        (c.alias ?? "").toLowerCase().includes(q) ||
        (c.whatsapp ?? "").includes(q)
      );
    });
    if (filter === "renovar") {
      // Por renovar: ordenados por urgencia, sin letras.
      return [{ letter: "", items: [...list].sort((a, b) => (a.proximo ?? "").localeCompare(b.proximo ?? "")) }];
    }
    const map = new Map<string, ClientOverview[]>();
    for (const c of list) {
      const l = c.nombre
        .trim()
        .charAt(0)
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      const key = /[A-ZÑ]/.test(l) ? l : "#";
      map.set(key, [...(map.get(key) ?? []), c]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, "es")).map(([letter, items]) => ({ letter, items }));
  }, [clients, query, filter]);

  const total = groups.reduce((n, g) => n + g.items.length, 0);

  const exportCSV = () => {
    const headers = ["Nombre", "Alias", "WhatsApp", "Perfiles", "Próximo vencimiento"];
    const rows = clients.map((c) => [c.nombre, c.alias || "", c.whatsapp || "", String(c.perfiles), c.proximo || ""]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clientes-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <PageTitle
        title="Clientes"
        subtitle={loading ? " " : `${clients.length} ${clients.length === 1 ? "cliente" : "clientes"}`}
        actions={
          <>
            <button
              type="button"
              onClick={exportCSV}
              aria-label="Exportar CSV"
              className="pressable flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-muted-foreground"
            >
              <Download className="h-[18px] w-[18px]" strokeWidth={1.9} />
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="pressable flex h-10 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold text-foreground"
            >
              <UserPlus className="h-4 w-4" strokeWidth={2} />
              Nuevo cliente
            </button>
          </>
        }
      />

      <Reveal y={10} delay={0.1} className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            type="search"
            placeholder="Buscar por nombre, alias o número"
            className="h-11 w-full rounded-xl bg-secondary pr-10 pl-10 text-[15px] text-foreground outline-none placeholder:text-muted-foreground focus:bg-card focus:ring-4 focus:ring-ring/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Borrar búsqueda"
              className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1" role="radiogroup" aria-label="Filtrar">
          {FILTERS.map((f) => {
            const n = f.id === "renovar" ? counts.renovar : f.id === "sin" ? counts.sin : null;
            return (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={cn(
                  "h-9 rounded-lg text-[13px] font-semibold transition-colors",
                  filter === f.id ? "bg-card text-foreground shadow-card" : "text-muted-foreground"
                )}
              >
                {f.label}
                {n ? <span className="ml-1 tabular-nums opacity-60">{n}</span> : null}
              </button>
            );
          })}
        </div>
      </Reveal>

      {loading ? (
        <div className="space-y-2" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton h-16 rounded-2xl" />
          ))}
        </div>
      ) : total === 0 ? (
        <div className="rounded-2xl bg-card px-6 py-10 text-center shadow-card">
          <p className="text-headline text-foreground">
            {query ? "Sin resultados" : filter === "renovar" ? "Nadie por renovar" : "No hay clientes aquí"}
          </p>
          <p className="mt-1 text-footnote text-muted-foreground">
            {query ? "Prueba con otro nombre o número." : "Todo en orden por ahora."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.letter || "lista"} aria-label={g.letter || "Por renovar"}>
              {g.letter && (
                <h2 className="sticky top-12 z-10 px-4 pb-1 text-footnote font-semibold text-muted-foreground sm:top-14">
                  {g.letter}
                </h2>
              )}
              <ul className="stagger-children divide-y divide-border/60 overflow-hidden rounded-2xl bg-card shadow-card">
                {g.items.map((c) => {
                  const st = status(c);
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => openClient(c.id)} className="pressable flex w-full items-center gap-3 px-4 py-3 text-left">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/12 text-[15px] font-semibold text-primary">
                          {c.nombre.trim().charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-medium text-foreground">
                            {c.nombre}
                            {c.alias ? <span className="font-normal text-muted-foreground"> · {c.alias}</span> : null}
                          </span>
                          <span className="block truncate text-footnote text-muted-foreground">{subline(c)}</span>
                        </span>
                        {st && (
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold ${st.tone}`}>
                            {st.text}
                          </span>
                        )}
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/50" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <ClientForm
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) {
            invalidate(KEY, "clients", "sale-options");
            load();
          }
        }}
      />
    </div>
  );
}
