"use client";

import { useQuickView } from "@/components/sheets/QuickView";
import { toast } from "sonner";
import { MessageCircle, RotateCw } from "lucide-react";
import { motion } from "motion/react";
import { rowExit, spring } from "@/lib/motion";
import type { SubscriptionWithDetails } from "@/types";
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

export function clientOf(sub: SubscriptionWithDetails) {
  return (sub.clients ?? {}) as {
    id?: string;
    nombre_completo?: string;
    alias?: string | null;
    whatsapp?: string | null;
  };
}

export function platformOf(sub: SubscriptionWithDetails): string {
  return sub.accounts
    ? (getPlataformaByValue(sub.accounts.plataforma)?.label ??
        sub.accounts.plataforma)
    : "Sin cuenta";
}

export function dueLabel(
  days: number,
  estado?: string,
  fecha?: string,
): { text: string; tone: "red" | "amber" | "muted" } {
  if (estado === "Suspendido") return { text: "Suspendida", tone: "muted" };
  if (days < 0) {
    const n = -days;
    return {
      text: n === 1 ? "Venció ayer" : `Venció hace ${n} días`,
      tone: "red",
    };
  }
  if (days === 0) return { text: "Vence hoy", tone: "red" };
  if (days === 1) return { text: "Vence mañana", tone: "amber" };
  if (days <= 10)
    return {
      text: `Vence en ${days} días`,
      tone: days <= 3 ? "amber" : "muted",
    };
  return {
    text: fecha
      ? `Vence el ${formatDateOnly(fecha, "es-PE", { day: "numeric", month: "short" })}`
      : `Vence en ${days} días`,
    tone: "muted",
  };
}

export const TONE: Record<"red" | "amber" | "muted", string> = {
  red: "text-red-600 dark:text-red-400",
  amber: "text-amber-600 dark:text-amber-400",
  muted: "text-muted-foreground",
};

/**
 * Renueva un mes y muestra un aviso con "Deshacer" (6 s).
 * `onFail` se llama si el servidor falla; `onUndone` si el usuario deshace.
 */
export async function renewWithUndo(
  sub: SubscriptionWithDetails,
  {
    onFail,
    onDone,
    onUndone,
  }: { onFail?: () => void; onDone?: () => void; onUndone?: () => void } = {},
): Promise<boolean> {
  const result = await renewSubscription(sub.id, 1);
  if (result.error || !result.newExpiry) {
    onFail?.();
    toast.error(result.error ?? "No se pudo renovar");
    return false;
  }
  haptic();
  invalidate("subscriptions");
  onDone?.();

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
            invalidate("subscriptions");
            onUndone?.();
            toast("Renovación deshecha");
          },
        }
      : undefined,
  });
  return true;
}

/**
 * Fila de suscripción con WhatsApp y "Renovar".
 * - variant "agenda": el título es el cliente (lleva a su ficha).
 * - variant "client": el título es la plataforma (dentro de la ficha del cliente).
 */
export function SubscriptionRow({
  sub,
  onRenew,
  pending,
  variant = "agenda",
}: {
  sub: SubscriptionWithDetails;
  onRenew: (sub: SubscriptionWithDetails) => void;
  pending: boolean;
  variant?: "agenda" | "client";
}) {
  const { openProfile } = useQuickView();
  const client = clientOf(sub);
  const days = daysUntil(sub.fecha_vencimiento);
  const due = dueLabel(days, sub.estado, sub.fecha_vencimiento);
  const platform = platformOf(sub);
  const message =
    days < 0 ? generateExpiryMessage(sub) : generateRenewalMessage(sub);
  const name = client.nombre_completo ?? "Sin cliente";

  const body = (
    <>
      {variant === "agenda" ? (
        <>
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
        </>
      ) : (
        <>
          <p className="truncate text-[15px] font-medium text-foreground">
            {platform}
          </p>
          <p className="truncate text-footnote text-muted-foreground">
            {sub.nombre_perfil}
            {sub.precio_cobrado != null
              ? ` · S/ ${Number(sub.precio_cobrado).toFixed(2)}`
              : ""}
          </p>
        </>
      )}
      {/* Sin cn(): tailwind-merge descartaría text-footnote al verlo junto a un color */}
      <p className={`text-footnote font-medium ${TONE[due.tone]}`}>
        {due.text}
      </p>
    </>
  );

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={rowExit}
      transition={spring.gentle}
      className="flex items-center gap-3 overflow-hidden px-4 py-3"
    >
      <button
        type="button"
        onClick={() => openProfile(sub.id, sub)}
        className="pressable min-w-0 flex-1 text-left"
      >
        {body}
      </button>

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
        {sub.estado !== "Suspendido" && (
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
        )}
      </div>
    </motion.li>
  );
}
