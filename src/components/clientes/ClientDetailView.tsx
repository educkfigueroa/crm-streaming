"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "motion/react";
import { ChevronLeft, MessageCircle, Plus, StickyNote } from "lucide-react";
import type { ClientDetail } from "@/lib/actions/sales";
import type { SubscriptionWithDetails } from "@/types";
import { PageTitle } from "@/components/shared/PageTitle";
import { Reveal } from "@/components/motion/Reveal";
import {
  SubscriptionRow,
  renewWithUndo,
} from "@/components/subscriptions/SubscriptionRow";
import { useNewSale } from "@/components/sales/NewSale";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import { daysUntil } from "@/lib/utils";

/**
 * Ficha de cliente: sus perfiles con "Renovar" y WhatsApp, sus notas y el botón
 * para venderle otro perfil. Reemplaza a la pestaña de Suscripciones en el día a día.
 */
export function ClientDetailView({ client }: { client: ClientDetail }) {
  const router = useRouter();
  const { openSale } = useNewSale();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const subs = client.suscripciones;
  const activas = subs.filter((s) => s.estado !== "Suspendido");
  const suspendidas = subs.filter((s) => s.estado === "Suspendido");
  const total = activas.reduce(
    (sum, s) => sum + (Number(s.precio_cobrado) || 0),
    0,
  );
  const vencidas = activas.filter(
    (s) => daysUntil(s.fecha_vencimiento) < 0,
  ).length;

  const renew = async (sub: SubscriptionWithDetails) => {
    setPendingId(sub.id);
    await renewWithUndo(sub, {
      onDone: () => startTransition(() => router.refresh()),
      onUndone: () => startTransition(() => router.refresh()),
    });
    setPendingId(null);
  };

  const subtitle = [
    client.alias,
    `${activas.length} ${activas.length === 1 ? "perfil" : "perfiles"}`,
    total > 0 ? `S/ ${total.toFixed(2)} por periodo` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-7">
      <Link
        href="/clientes"
        className="pressable -mb-3 inline-flex items-center gap-0.5 text-[15px] font-medium text-primary"
      >
        <ChevronLeft className="h-5 w-5" strokeWidth={2.2} />
        Clientes
      </Link>

      <PageTitle title={client.nombre} subtitle={subtitle} />

      <Reveal y={12} delay={0.1}>
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3">
          {client.whatsapp ? (
            <a
              href={getWhatsAppUrl(
                client.whatsapp,
                `Hola ${client.nombre.split(" ")[0]}, `,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500/12 px-4 text-[15px] font-semibold text-emerald-700 dark:text-emerald-400"
            >
              <MessageCircle className="h-[18px] w-[18px]" strokeWidth={1.9} />
              WhatsApp
            </a>
          ) : (
            <span className="flex h-11 items-center justify-center rounded-xl bg-secondary px-4 text-footnote text-muted-foreground">
              Sin WhatsApp
            </span>
          )}
          <button
            type="button"
            onClick={() => openSale(client.id)}
            className="pressable flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground"
          >
            <Plus className="h-[18px] w-[18px]" strokeWidth={2.4} />
            Vender perfil
          </button>
        </div>
      </Reveal>

      {vencidas > 0 && (
        <p className="rounded-xl bg-red-500/10 px-4 py-2.5 text-footnote font-medium text-red-700 dark:text-red-400">
          {vencidas === 1
            ? "1 perfil vencido sin renovar"
            : `${vencidas} perfiles vencidos sin renovar`}
        </p>
      )}

      <Reveal y={20} delay={0.15}>
        <section aria-label="Perfiles" className="space-y-1.5">
          <h2 className="px-4 text-footnote font-medium uppercase tracking-wide text-muted-foreground">
            Perfiles
          </h2>
          {activas.length === 0 ? (
            <div className="rounded-2xl bg-card px-4 py-8 text-center shadow-card">
              <p className="text-[15px] text-foreground">
                Este cliente no tiene perfiles activos.
              </p>
              <button
                type="button"
                onClick={() => openSale(client.id)}
                className="pressable mt-3 text-[15px] font-semibold text-primary"
              >
                Venderle uno
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl bg-card shadow-card">
              <AnimatePresence initial={false}>
                {activas.map((sub) => (
                  <SubscriptionRow
                    key={sub.id}
                    sub={sub}
                    variant="client"
                    onRenew={renew}
                    pending={pendingId === sub.id}
                  />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>
      </Reveal>

      {suspendidas.length > 0 && (
        <section aria-label="Suspendidos" className="space-y-1.5">
          <h2 className="px-4 text-footnote font-medium uppercase tracking-wide text-muted-foreground">
            Suspendidos
          </h2>
          <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl bg-card opacity-70 shadow-card">
            {suspendidas.map((sub) => (
              <SubscriptionRow
                key={sub.id}
                sub={sub}
                variant="client"
                onRenew={renew}
                pending={false}
              />
            ))}
          </ul>
        </section>
      )}

      {client.notas && (
        <Reveal y={16}>
          <section className="flex gap-3 rounded-2xl bg-card p-4 shadow-card">
            <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <p className="whitespace-pre-wrap text-[15px] text-foreground">
              {client.notas}
            </p>
          </section>
        </Reveal>
      )}

      <Link
        href={`/suscripciones?cliente=${client.id}`}
        className="block text-center text-footnote font-medium text-muted-foreground hover:text-foreground"
      >
        Editar perfiles, PIN o fechas en la vista completa →
      </Link>
    </div>
  );
}
