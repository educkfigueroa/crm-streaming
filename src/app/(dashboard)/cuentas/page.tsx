"use client";

import { useState, useEffect } from "react";
import { Plus, Tv } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountsTable } from "@/components/cuentas/AccountsTable";
import { AccountForm } from "@/components/cuentas/AccountForm";
import { IptvManager } from "@/components/cuentas/IptvManager";
import { TableSkeleton } from "@/components/ui/skeleton";
import { getAccounts } from "@/lib/actions/accounts";
import { getSubscriptions } from "@/lib/actions/subscriptions";
import type { Account, Subscription } from "@/types";
import { PageTitle } from "@/components/shared/PageTitle";
import { cachedFetch, peek } from "@/lib/client-cache";
import { DATA_CHANGED_EVENT } from "@/components/sheets/QuickView";

export default function CuentasPage() {
  const [accounts, setAccounts] = useState<Account[]>(() => peek<Account[]>("accounts") ?? []);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(
    () => peek<Subscription[]>("subscriptions") ?? []
  );
  const [loading, setLoading] = useState(() => !(peek("accounts") && peek("subscriptions")));
  const [formOpen, setFormOpen] = useState(false);
  const [filterPlataforma, setFilterPlataforma] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const loadData = async (background = false) => {
    if (!background) setLoading(true);
    const [accountsData, subsData] = await Promise.all([
      cachedFetch("accounts", getAccounts),
      cachedFetch("subscriptions", getSubscriptions),
    ]);
    setAccounts(accountsData);
    setSubscriptions(subsData);
    if (!background) setLoading(false);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([cachedFetch("accounts", getAccounts), cachedFetch("subscriptions", getSubscriptions)]).then(
      ([accountsData, subsData]) => {
        if (cancelled) return;
        setAccounts(accountsData);
        setSubscriptions(subsData);
        setLoading(false);
      }
    );
    // Si se cambia algo desde una tarjeta (renovar, editar), recargar.
    const onChanged = () =>
      Promise.all([cachedFetch("accounts", getAccounts), cachedFetch("subscriptions", getSubscriptions)]).then(
        ([a, s]) => {
          if (cancelled) return;
          setAccounts(a);
          setSubscriptions(s);
        }
      );
    window.addEventListener(DATA_CHANGED_EVENT, onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(DATA_CHANGED_EVENT, onChanged);
    };
  }, []);

  const allStreaming = accounts.filter((a) => a.plataforma !== "iptv");
  const availablePlatforms = Object.entries(
    allStreaming.reduce<Record<string, number>>((m, a) => ((m[a.plataforma] = (m[a.plataforma] ?? 0) + 1), m), {})
  )
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count);
  let streamingAccounts = allStreaming;

  if (filterPlataforma !== "all") {
    streamingAccounts = streamingAccounts.filter((a) => a.plataforma === filterPlataforma);
  }

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    streamingAccounts = streamingAccounts.filter(
      (a) =>
        a.correo?.toLowerCase().includes(q) ||
        a.plataforma?.toLowerCase().includes(q) ||
        a.proveedor?.toLowerCase().includes(q)
    );
  }

  return (
    <div className="space-y-6 pb-4">
      {/* Header */}
      <PageTitle title="Cuentas" subtitle="Gestiona tus cuentas de streaming" />

      {/* Streaming accounts summary card */}
      <div className="rounded-2xl p-5 bg-card shadow-card transition-all duration-300 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10">
            <Tv className="h-5 w-5 text-blue-500 dark:text-blue-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Cuentas Streaming</h3>
            <p className="text-xs text-muted-foreground">{streamingAccounts.length} cuentas</p>
          </div>
        </div>
        <button
          onClick={() => setFormOpen(true)}
          className="h-8 w-8 rounded-lg bg-blue-500/10 text-blue-500 dark:text-blue-400 hover:bg-blue-500/20 flex items-center justify-center transition-colors"
          title="Agregar cuenta"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <AccountsTable
          accounts={streamingAccounts}
          subscriptions={subscriptions}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterPlataforma={filterPlataforma}
          onPlataformaChange={setFilterPlataforma}
          onDataChange={() => loadData(true)}
          availablePlatforms={availablePlatforms}
        />
      )}

      {/* IPTV Manager (uses extracted component) */}
      <IptvManager accounts={accounts} onUpdate={() => loadData(true)} />

      {/* Streaming Account Form */}
      <AccountForm
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) loadData(true);
        }}
      />
    </div>
  );
}
