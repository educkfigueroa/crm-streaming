"use client";

import { useEffect } from "react";
import { getAccounts } from "@/lib/actions/accounts";
import { getClients } from "@/lib/actions/clients";
import { getClientsOverview } from "@/lib/actions/sales";
import { getSubscriptions } from "@/lib/actions/subscriptions";
import { cachedFetch } from "@/lib/client-cache";

/**
 * Carga en segundo plano los datos de Clientes, Cuentas y Suscripciones, para que
 * la primera visita a cada sección ya tenga datos en memoria. Corre una sola vez,
 * cuando el navegador está libre, y no bloquea la pantalla.
 */
export function CachePrefetch() {
  useEffect(() => {
    const run = () => {
      cachedFetch("clients-overview", getClientsOverview).catch(() => {});
      cachedFetch("clients", getClients).catch(() => {});
      cachedFetch("accounts", getAccounts).catch(() => {});
      cachedFetch("subscriptions", getSubscriptions).catch(() => {});
    };
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1200));
    const id = idle(run) as number;
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, []);
  return null;
}
