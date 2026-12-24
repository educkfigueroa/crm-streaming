"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SubscriptionsTable } from "@/components/suscripciones/SubscriptionsTable";
import { SubscriptionForm } from "@/components/suscripciones/SubscriptionForm";
import { SubscriptionsRefresh } from "@/components/suscripciones/SubscriptionsRefresh";
import { TableSkeleton } from "@/components/ui/skeleton";
import { getSubscriptions } from "@/lib/actions/subscriptions";
import { getClients } from "@/lib/actions/clients";
import { calcularEstado } from "@/lib/utils";
import type { SubscriptionWithDetails, Client } from "@/types";
import { PageTitle } from "@/components/shared/PageTitle";
import { cachedFetch, peek } from "@/lib/client-cache";

function SuscripcionesContent() {
  const searchParams = useSearchParams();
  const clienteId = searchParams.get("cliente");

  const [subscriptions, setSubscriptions] = useState<SubscriptionWithDetails[]>(
    () => peek<SubscriptionWithDetails[]>("subscriptions") ?? []
  );
  const [loading, setLoading] = useState(() => !peek("subscriptions"));
  const [formOpen, setFormOpen] = useState(false);
  const [filteredClient, setFilteredClient] = useState<Client | null>(null);
  const [filterEstado, setFilterEstado] = useState<string>("all");
  const [filterPlataforma, setFilterPlataforma] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const loadSubscriptions = async (background = false) => {
    if (!background) setLoading(true);
    const data = await cachedFetch("subscriptions", getSubscriptions);
    setSubscriptions(data);
    if (!background) setLoading(false);
  };

  useEffect(() => {
    let cancelled = false;
    cachedFetch("subscriptions", getSubscriptions).then((data) => {
      if (cancelled) return;
      setSubscriptions(data);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [clienteId]);

  useEffect(() => {
    if (!clienteId) return;
    let cancelled = false;
    cachedFetch("clients", getClients).then((clients) => {
      if (cancelled) return;
      const client = clients.find((c) => c.id === clienteId);
      setFilteredClient(client || null);
    });
    return () => {
      cancelled = true;
    };
  }, [clienteId]);

  let filteredSubscriptions = clienteId
    ? subscriptions.filter((sub) => sub.cliente_id === clienteId)
    : subscriptions;

  if (filterEstado !== "all") {
    filteredSubscriptions = filteredSubscriptions.filter((sub) => {
      return sub.estadoCalculado === filterEstado;
    });
  }

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    filteredSubscriptions = filteredSubscriptions.filter(
      (sub) =>
        sub.nombre_perfil?.toLowerCase().includes(q) ||
        sub.clients?.nombre_completo?.toLowerCase().includes(q) ||
        sub.accounts?.plataforma?.toLowerCase().includes(q) ||
        sub.accounts?.correo?.toLowerCase().includes(q)
    );
  }

  // Compute available platforms from subscriptions
  const availablePlatforms = Array.from(
    new Set(subscriptions.map((s) => s.accounts?.plataforma).filter(Boolean))
  ).map((p) => ({
    value: p!,
    label: p === "iptv" ? "IPTV" : p!.charAt(0).toUpperCase() + p!.slice(1).replace(/_/g, " "),
  }));

  // Platform filter
  if (filterPlataforma !== "all") {
    filteredSubscriptions = filteredSubscriptions.filter(
      (sub) => sub.accounts?.plataforma === filterPlataforma
    );
  }

  const displayClient = clienteId ? filteredClient : null;

  const estadoDe = (sub: SubscriptionWithDetails) =>
    sub.estadoCalculado || calcularEstado(sub.fecha_vencimiento);

  const stats = {
    total: filteredSubscriptions.length,
    activas: filteredSubscriptions.filter((s) => estadoDe(s) === "Activo").length,
    porVencer: filteredSubscriptions.filter((s) => estadoDe(s) === "Por Vencer").length,
    vencidas: filteredSubscriptions.filter((s) => estadoDe(s) === "Vencido").length,
  };

  return (
    <SubscriptionsRefresh>
      <div className="space-y-6 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <PageTitle
            title="Suscripciones"
            subtitle={
              displayClient
                ? `Suscripciones de ${displayClient.nombre_completo}`
                : "Perfiles asignados a clientes"
            }
          />
          <Button
            onClick={() => setFormOpen(true)}
            className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-medium shadow-lg transition-all duration-200 hover:scale-[1.02] self-start sm:self-auto"
          >
            <Plus className="h-4 w-4 mr-2" />
            Nueva suscripción
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Total", value: stats.total, valueClass: "text-foreground" },
            { label: "Activas", value: stats.activas, valueClass: "text-emerald-500 dark:text-emerald-400" },
            { label: "Por vencer", value: stats.porVencer, valueClass: "text-amber-500 dark:text-amber-400" },
            { label: "Vencidas", value: stats.vencidas, valueClass: "text-red-500 dark:text-red-400" },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-border/50 bg-card p-4">
              <p className={`text-2xl font-bold tracking-tight ${s.valueClass}`}>{s.value}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <SubscriptionsTable
          subscriptions={filteredSubscriptions}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterEstado={filterEstado}
          onEstadoChange={setFilterEstado}
          filterPlataforma={filterPlataforma}
          onPlataformaChange={setFilterPlataforma}
          plataformas={availablePlatforms}
          onDataChange={() => loadSubscriptions(true)}
          onCreate={() => setFormOpen(true)}
        />
      )}

      <SubscriptionForm
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) loadSubscriptions(true);
        }}
        defaultClienteId={clienteId || undefined}
      />
    </div>
    </SubscriptionsRefresh>
  );
}

export default function SuscripcionesPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={5} />}>
      <SuscripcionesContent />
    </Suspense>
  );
}
