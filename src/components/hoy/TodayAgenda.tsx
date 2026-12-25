"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { SubscriptionWithDetails } from "@/types";
import type { TodayAgenda as Agenda } from "@/lib/actions/dashboard";
import {
  SubscriptionRow,
  renewWithUndo,
} from "@/components/subscriptions/SubscriptionRow";

function Section({
  title,
  items,
  onRenew,
  pendingId,
}: {
  title: string;
  items: SubscriptionWithDetails[];
  onRenew: (sub: SubscriptionWithDetails) => void;
  pendingId: string | null;
}) {
  return (
    <AnimatePresence initial={false}>
      {items.length > 0 && (
        <motion.section
          key={title}
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, height: 0, transition: { duration: 0.25 } }}
          className="overflow-hidden"
        >
          <h2 className="px-4 pb-1.5 text-footnote font-medium uppercase tracking-wide text-muted-foreground">
            {title} <span className="tabular-nums">({items.length})</span>
          </h2>
          <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl bg-card shadow-card">
            <AnimatePresence initial={false}>
              {items.map((sub) => (
                <SubscriptionRow
                  key={sub.id}
                  sub={sub}
                  onRenew={onRenew}
                  pending={pendingId === sub.id}
                />
              ))}
            </AnimatePresence>
          </ul>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

/**
 * Agenda del día: vencidas, las que vencen hoy y las de la semana, con WhatsApp y
 * renovación de un mes en un toque (se puede deshacer durante 6 segundos).
 */
export function TodayAgenda({ agenda }: { agenda: Agenda }) {
  const router = useRouter();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const visible = (list: SubscriptionWithDetails[]) =>
    list.filter((s) => !hidden.has(s.id));
  const vencidas = visible(agenda.vencidas);
  const hoy = visible(agenda.hoy);
  const proximas = visible(agenda.proximas);
  const pendientes = vencidas.length + hoy.length;

  const show = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

  const renew = async (sub: SubscriptionWithDetails) => {
    // Optimista: la fila desaparece al instante y vuelve si el servidor falla.
    setPendingId(sub.id);
    setHidden((prev) => new Set(prev).add(sub.id));
    await renewWithUndo(sub, {
      onFail: () => show(sub.id),
      onDone: () => startTransition(() => router.refresh()),
      onUndone: () => {
        show(sub.id);
        startTransition(() => router.refresh());
      },
    });
    setPendingId(null);
  };

  return (
    <div className="space-y-5">
      <p className="text-[15px] text-muted-foreground">
        {pendientes === 0 ? (
          proximas.length === 0 ? (
            "Nada pendiente esta semana."
          ) : (
            `Hoy no hay pendientes · ${proximas.length} vencen esta semana`
          )
        ) : (
          <>
            <span className="font-semibold text-foreground tabular-nums">
              {pendientes}
            </span>{" "}
            {pendientes === 1 ? "pendiente para hoy" : "pendientes para hoy"}
            {proximas.length > 0
              ? ` · ${proximas.length} vencen esta semana`
              : ""}
          </>
        )}
      </p>

      {pendientes === 0 && proximas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-card px-6 py-10 text-center shadow-card">
          <CheckCircle2
            className="h-10 w-10 text-emerald-500"
            strokeWidth={1.6}
          />
          <p className="text-headline text-foreground">Todo al día</p>
          <p className="text-footnote text-muted-foreground">
            No hay suscripciones por renovar en los próximos 7 días.
          </p>
        </div>
      ) : (
        <>
          <Section
            title="Vencen hoy"
            items={hoy}
            onRenew={renew}
            pendingId={pendingId}
          />
          <Section
            title="Vencidas sin renovar"
            items={vencidas}
            onRenew={renew}
            pendingId={pendingId}
          />
          <Section
            title="Próximos 7 días"
            items={proximas}
            onRenew={renew}
            pendingId={pendingId}
          />
        </>
      )}
    </div>
  );
}
