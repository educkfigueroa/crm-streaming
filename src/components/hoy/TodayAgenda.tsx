"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { CheckCircle2, MessageCircle, RotateCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { rowExit, spring } from "@/lib/motion";
import type { SubscriptionWithDetails } from "@/types";
import type { TodayAgenda as Agenda } from "@/lib/actions/dashboard";
import { renewSubscription, undoRenewal } from "@/lib/actions/subscriptions";
import { getPlataformaByValue } from "@/lib/constants";
import {
  generateExpiryMessage,
  generateRenewalMessage,
  getWhatsAppUrl,
} from "@/lib/whatsapp";
import { cn, daysUntil, formatDateOnly } from "@/lib/utils";
import { invalidate } from "@/lib/client-cache";
import { haptic } from "@/lib/platform";

function clientOf(sub: SubscriptionWithDetails) {
  return (sub.clients ?? {}) as {
    id?: string;
    nombre_completo?: string;
    alias?: string | null;
    whatsapp?: string | null;
  };
}

function dueLabel(days: number): {
  text: string;
  tone: "red" | "amber" | "muted";
} {
  if (days < 0) {
    const n = -days;
    return {
      text: n === 1 ? "Venció ayer" : `Venció hace ${n} días`,
      tone: "red",
    };
  }
  if (days === 0) return { text: "Vence hoy", tone: "red" };
  if (days === 1) return { text: "Vence mañana", tone: "amber" };
  return { text: `En ${days} días`, tone: days <= 3 ? "amber" : "muted" };
}

const TONE: Record<"red" | "amber" | "muted", string> = {
  red: "text-red-600 dark:text-red-400",
  amber: "text-amber-600 dark:text-amber-400",
  muted: "text-muted-foreground",
};

function AgendaRow({
  sub,
  onRenew,
  pending,
}: {
  sub: SubscriptionWithDetails;
  onRenew: (sub: SubscriptionWithDetails) => void;
  pending: boolean;
}) {
  const client = clientOf(sub);
  const days = daysUntil(sub.fecha_vencimiento);
  const due = dueLabel(days);
  const platform = sub.accounts
    ? (getPlataformaByValue(sub.accounts.plataforma)?.label ??
      sub.accounts.plataforma)
    : "Sin cuenta";
  const message =
    days < 0 ? generateExpiryMessage(sub) : generateRenewalMessage(sub);
  const name = client.nombre_completo ?? "Sin cliente";

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={rowExit}
      transition={spring.gentle}
      className="flex items-center gap-3 overflow-hidden px-4 py-3"
    >
      <Link
        href={
          client.id ? `/suscripciones?cliente=${client.id}` : "/suscripciones"
        }
        className="min-w-0 flex-1"
      >
        <p className="truncate text-[15px] font-medium text-foreground">
          {name}
          {client.alias ? (
            <span className="font-normal text-muted-foreground">
              {" "}
              · {client.alias}
            </span>
          ) : null}
        </p>
        <p className="truncate text-footnote text-muted-foreground">
          {platform} · {sub.nombre_perfil}
        </p>
        <p className={cn("text-footnote font-medium", TONE[due.tone])}>
          {due.text}
        </p>
      </Link>

      <div className="flex shrink-0 items-center gap-1.5">
        {client.whatsapp ? (
          <a
            href={getWhatsAppUrl(client.whatsapp, message)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Escribir a ${name} por WhatsApp`}
            className="pressable flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          >
            <MessageCircle className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </a>
        ) : null}
        <button
          type="button"
          disabled={pending}
          onClick={() => onRenew(sub)}
          aria-label={`Renovar ${sub.nombre_perfil} un mes`}
          className="pressable flex h-9 items-center gap-1.5 rounded-full bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground disabled:opacity-50"
        >
          <RotateCw
            className={cn("h-3.5 w-3.5", pending && "animate-spin")}
            strokeWidth={2.2}
          />
          Renovar
        </button>
      </div>
    </motion.li>
  );
}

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
                <AgendaRow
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
    const result = await renewSubscription(sub.id, 1);
    setPendingId(null);
    if (result.error || !result.newExpiry) {
      show(sub.id);
      toast.error(result.error ?? "No se pudo renovar");
      return;
    }
    haptic();
    invalidate("subscriptions");
    startTransition(() => router.refresh());

    const name = clientOf(sub).nombre_completo ?? sub.nombre_perfil;
    const until = formatDateOnly(result.newExpiry, "es-PE", {
      day: "numeric",
      month: "short",
    });
    const previous = result.previous;
    toast.success(`${name} renovado hasta el ${until}`, {
      duration: 6000,
      action: previous
        ? {
            label: "Deshacer",
            onClick: async () => {
              const undo = await undoRenewal(sub.id, previous);
              if (undo.error) {
                toast.error(undo.error);
                return;
              }
              show(sub.id);
              invalidate("subscriptions");
              startTransition(() => router.refresh());
              toast("Renovación deshecha");
            },
          }
        : undefined,
    });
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
