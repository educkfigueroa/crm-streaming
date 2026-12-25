"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  MessageCircle,
  Pencil,
  RotateCw,
  Send,
  ShoppingBag,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ClientForm } from "@/components/clientes/ClientForm";
import { SubscriptionForm } from "@/components/suscripciones/SubscriptionForm";
import { useNewSale } from "@/components/sales/NewSale";
import { clientOf, dueLabel, platformOf, renewWithUndo, TONE } from "@/components/subscriptions/SubscriptionRow";
import { getSubscription } from "@/lib/actions/subscriptions";
import { getClientDetail, type ClientDetail } from "@/lib/actions/sales";
import { invalidate } from "@/lib/client-cache";
import { getPlataformaLogo, isIptv } from "@/lib/constants";
import { haptic } from "@/lib/platform";
import { daysUntil, formatDateOnly } from "@/lib/utils";
import {
  generateRenewalMessage,
  generateExpiryMessage,
  generateWelcomeMessage,
  getWhatsAppUrl,
} from "@/lib/whatsapp";
import type { Client, SubscriptionWithDetails } from "@/types";

/* ------------------------------------------------------------------ */
/* Tarjeta rápida: un cliente o un perfil, encima de la página.         */
/* Desde un cliente se puede abrir uno de sus perfiles y volver.        */
/* ------------------------------------------------------------------ */

type Entry =
  | { type: "client"; id: string }
  | { type: "profile"; id: string; initial?: SubscriptionWithDetails };

interface QuickViewApi {
  openClient: (id: string) => void;
  openProfile: (id: string, initial?: SubscriptionWithDetails) => void;
}

const QuickViewContext = createContext<QuickViewApi | null>(null);

export function useQuickView(): QuickViewApi {
  const ctx = useContext(QuickViewContext);
  if (!ctx) throw new Error("useQuickView fuera de QuickViewProvider");
  return ctx;
}

/** Aviso para que las páginas abiertas vuelvan a cargar sus datos. */
export const DATA_CHANGED_EVENT = "crm:data-changed";

export function QuickViewProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { openSale } = useNewSale();
  const [stack, setStack] = useState<Entry[]>([]);
  const [editClient, setEditClient] = useState<Client | null>(null);
  const [editSub, setEditSub] = useState<SubscriptionWithDetails | null>(null);

  const push = useCallback((entry: Entry) => {
    haptic();
    // Si ya está abierta la tarjeta, se apila (con "Atrás"); si no, empieza de cero.
    setStack((s) => (s.length ? [...s, entry] : [entry]));
  }, []);

  const api = useMemo<QuickViewApi>(
    () => ({
      openClient: (id) => push({ type: "client", id }),
      openProfile: (id, initial) => push({ type: "profile", id, initial }),
    }),
    [push]
  );

  const close = () => setStack([]);
  const back = () => setStack((s) => s.slice(0, -1));

  const changed = useCallback(() => {
    invalidate("subscriptions", "clients", "clients-overview", "accounts", "sale-options");
    router.refresh();
    window.dispatchEvent(new Event(DATA_CHANGED_EVENT));
  }, [router]);

  const top = stack[stack.length - 1];

  return (
    <QuickViewContext.Provider value={api}>
      {children}

      <Dialog open={stack.length > 0} onOpenChange={(o) => !o && close()}>
        <DialogContent
          showCloseButton={false}
          className="max-h-[90dvh] gap-0 overflow-y-auto overscroll-contain p-0 sm:max-w-md max-sm:pt-5"
        >
          <DialogTitle className="sr-only">
            {top?.type === "client" ? "Cliente" : "Perfil"}
          </DialogTitle>
          {/* Barra superior: Atrás / Cerrar */}
          <div className="sticky top-0 z-10 flex items-center justify-between bg-popover/90 px-3 pt-2 pb-1 backdrop-blur">
            {stack.length > 1 ? (
              <button
                type="button"
                onClick={back}
                className="pressable flex h-9 items-center gap-0.5 rounded-full pr-3 pl-1.5 text-[15px] font-medium text-primary"
              >
                <ChevronLeft className="h-5 w-5" />
                Atrás
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={close}
              aria-label="Cerrar"
              className="pressable flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-muted-foreground"
            >
              <X className="h-4 w-4" strokeWidth={2.2} />
            </button>
          </div>

          <AnimatePresence mode="popLayout" initial={false}>
            {top && (
              <motion.div
                key={`${top.type}-${top.id}-${stack.length}`}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
                className="px-4 pb-5 sm:px-5"
              >
                {top.type === "client" ? (
                  <ClientCard
                    id={top.id}
                    onOpenProfile={(sub) => push({ type: "profile", id: sub.id, initial: sub })}
                    onNewSale={() => {
                      close();
                      openSale(top.id);
                    }}
                    onEdit={(c) => {
                      close();
                      setEditClient(c);
                    }}
                  />
                ) : (
                  <ProfileCard
                    id={top.id}
                    initial={top.initial}
                    fromClient={stack[stack.length - 2]?.type === "client"}
                    onOpenClient={(clientId) => {
                      const prev = stack[stack.length - 2];
                      if (prev?.type === "client" && prev.id === clientId) back();
                      else push({ type: "client", id: clientId });
                    }}
                    onEdit={(sub) => {
                      close();
                      setEditSub(sub);
                    }}
                    onChanged={changed}
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </DialogContent>
      </Dialog>

      <ClientForm
        open={!!editClient}
        client={editClient ?? undefined}
        onOpenChange={(o) => {
          if (!o) {
            setEditClient(null);
            changed();
          }
        }}
      />
      <SubscriptionForm
        open={!!editSub}
        subscription={editSub}
        onOpenChange={(o) => {
          if (!o) {
            setEditSub(null);
            changed();
          }
        }}
      />
    </QuickViewContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Piezas compartidas                                                   */
/* ------------------------------------------------------------------ */

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      haptic();
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1600);
    } catch {
      /* el navegador no dio permiso */
    }
  };
  return { copied, copy };
}

function Field({
  label,
  value,
  mono,
  secret,
  copyKey,
  copied,
  onCopy,
}: {
  label: string;
  value: string;
  mono?: boolean;
  secret?: boolean;
  copyKey: string;
  copied: string | null;
  onCopy: (key: string, text: string) => void;
}) {
  const done = copied === copyKey;
  return (
    <button
      type="button"
      onClick={() => onCopy(copyKey, value)}
      className="pressable flex w-full items-center gap-3 px-4 py-3 text-left"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] text-muted-foreground">{label}</span>
        <span className={`block truncate text-[16px] text-foreground ${mono ? "font-mono tracking-tight" : "font-medium"}`}>
          {secret ? "********" : value}
        </span>
      </span>
      <span
        className={`flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[12px] font-semibold ${
          done ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" : "bg-secondary text-muted-foreground"
        }`}
      >
        {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {done ? "Copiado" : "Copiar"}
      </span>
    </button>
  );
}

function ActionButton({
  icon: Icon,
  label,
  onClick,
  href,
  tone = "default",
  disabled,
  spinning,
}: {
  icon: typeof Copy;
  label: string;
  onClick?: () => void;
  href?: string;
  tone?: "default" | "primary" | "whatsapp";
  disabled?: boolean;
  spinning?: boolean;
}) {
  const cls = `pressable flex h-[68px] flex-col items-center justify-center gap-1 rounded-2xl text-[12px] font-semibold disabled:opacity-50 ${
    tone === "primary"
      ? "bg-primary text-primary-foreground"
      : tone === "whatsapp"
        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
        : "bg-secondary text-foreground"
  }`;
  const inner = (
    <>
      <Icon className={`h-5 w-5 ${spinning ? "animate-spin" : ""}`} strokeWidth={1.9} />
      {label}
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {inner}
    </a>
  ) : (
    <button type="button" onClick={onClick} disabled={disabled} className={cls}>
      {inner}
    </button>
  );
}

function PlatformBadge({ plataforma, label }: { plataforma?: string; label: string }) {
  const logo = plataforma ? getPlataformaLogo(plataforma) : null;
  return (
    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-secondary">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-8 w-8 object-contain" />
      ) : (
        <span className="text-lg font-bold text-muted-foreground">{label.charAt(0)}</span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Perfil: datos de acceso y acciones                                   */
/* ------------------------------------------------------------------ */

function ProfileCard({
  id,
  initial,
  fromClient,
  onOpenClient,
  onEdit,
  onChanged,
}: {
  id: string;
  initial?: SubscriptionWithDetails;
  fromClient: boolean;
  onOpenClient: (clientId: string) => void;
  onEdit: (sub: SubscriptionWithDetails) => void;
  onChanged: () => void;
}) {
  const [sub, setSub] = useState<SubscriptionWithDetails | null>(initial ?? null);
  const [loaded, setLoaded] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const { copied, copy } = useCopy();

  useEffect(() => {
    let cancelled = false;
    getSubscription(id).then((full) => {
      if (cancelled) return;
      if (full) {
        // Conserva el cliente que ya teníamos si la consulta trae menos campos.
        setSub((prev) => ({ ...full, clients: full.clients ?? prev?.clients }));
      }
      setLoaded(true);
    }).catch(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!sub) {
    return loaded ? (
      <p className="py-10 text-center text-muted-foreground">No se encontró este perfil.</p>
    ) : (
      <CardSkeleton />
    );
  }

  const client = clientOf(sub);
  const platform = platformOf(sub);
  const acc = sub.accounts;
  const iptv = acc ? isIptv(acc.plataforma) : false;
  const usuario = iptv ? acc?.usuario_xtream ?? "" : acc?.correo ?? "";
  const clave = acc?.contraseña ?? "";
  const url = acc?.url_server || acc?.servidor_xtream || "";
  const days = daysUntil(sub.fecha_vencimiento);
  const due = dueLabel(days, sub.estado, sub.fecha_vencimiento);
  const accesos = generateWelcomeMessage(sub);
  const phone = client.whatsapp ?? "";

  const renew = async () => {
    setRenewing(true);
    const ok = await renewWithUndo(sub, { onDone: onChanged, onUndone: onChanged });
    setRenewing(false);
    if (ok) {
      const fresh = await getSubscription(id);
      if (fresh) setSub((prev) => ({ ...fresh, clients: fresh.clients ?? prev?.clients }));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3.5 pt-1">
        <PlatformBadge plataforma={acc?.plataforma} label={platform} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-title-2 text-foreground">{platform}</h2>
          <p className="truncate text-[15px] text-muted-foreground">
            {/^perfil/i.test(sub.nombre_perfil) ? sub.nombre_perfil : `Perfil ${sub.nombre_perfil}`}
          </p>
          <p className={`text-footnote font-medium ${TONE[due.tone]}`}>{due.text}</p>
        </div>
      </div>

      {client.id && (
        <button
          type="button"
          onClick={() => onOpenClient(client.id!)}
          className="pressable flex w-full items-center gap-3 rounded-2xl bg-card px-4 py-3 text-left shadow-card"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/12 text-[14px] font-semibold text-primary">
            {(client.nombre_completo ?? "?").charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium text-foreground">{client.nombre_completo}</span>
            <span className="block text-footnote text-muted-foreground">
              {fromClient ? "Volver al cliente" : "Ver cliente"}
            </span>
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
        </button>
      )}

      <section>
        <h3 className="px-1 pb-1.5 text-footnote font-semibold tracking-wide text-muted-foreground uppercase">
          Datos de acceso
        </h3>
        {acc ? (
          <div className="divide-y divide-border/60 overflow-hidden rounded-2xl bg-card shadow-card">
            {iptv && url && <Field label="Servidor" value={url} mono copyKey="url" copied={copied} onCopy={copy} />}
            {usuario && (
              <Field label={iptv ? "Usuario" : "Correo"} value={usuario} copyKey="user" copied={copied} onCopy={copy} />
            )}
            {clave ? (
              <Field label="Contraseña" value={clave} mono secret copyKey="pass" copied={copied} onCopy={copy} />
            ) : !loaded ? (
              <div className="px-4 py-3">
                <div className="skeleton h-9 w-2/3 rounded-lg" />
              </div>
            ) : null}
            {!iptv && (
              <Field label="Perfil" value={sub.nombre_perfil} copyKey="perfil" copied={copied} onCopy={copy} />
            )}
            {sub.pin_perfil && (
              <Field label="PIN" value={sub.pin_perfil} mono secret copyKey="pin" copied={copied} onCopy={copy} />
            )}
          </div>
        ) : (
          <p className="rounded-2xl bg-card px-4 py-4 text-muted-foreground shadow-card">
            Este perfil no tiene una cuenta asignada.
          </p>
        )}
      </section>

      <div className="grid grid-cols-3 gap-2">
        {sub.estado !== "Suspendido" && (
          <ActionButton icon={RotateCw} label="Renovar" tone="primary" onClick={renew} disabled={renewing} spinning={renewing} />
        )}
        <ActionButton
          icon={copied === "all" ? Check : Copy}
          label={copied === "all" ? "Copiado" : "Copiar todo"}
          onClick={() => copy("all", accesos)}
          disabled={!acc}
        />
        {phone ? (
          <ActionButton icon={Send} label="Enviar accesos" tone="whatsapp" href={getWhatsAppUrl(phone, accesos)} />
        ) : (
          <ActionButton icon={Pencil} label="Editar" onClick={() => onEdit(sub)} />
        )}
        {phone && (
          <ActionButton
            icon={MessageCircle}
            label={days < 0 ? "Avisar vencido" : "Recordar pago"}
            tone="whatsapp"
            href={getWhatsAppUrl(phone, days < 0 ? generateExpiryMessage(sub) : generateRenewalMessage(sub))}
          />
        )}
        {phone && <ActionButton icon={Pencil} label="Editar" onClick={() => onEdit(sub)} />}
      </div>

      <dl className="grid grid-cols-2 gap-2 text-[13px]">
        <div className="rounded-xl bg-secondary/60 px-3 py-2">
          <dt className="text-muted-foreground">Vence</dt>
          <dd className="font-medium text-foreground">{formatDateOnly(sub.fecha_vencimiento)}</dd>
        </div>
        <div className="rounded-xl bg-secondary/60 px-3 py-2">
          <dt className="text-muted-foreground">Precio</dt>
          <dd className="font-medium text-foreground">
            {sub.precio_cobrado != null ? `S/ ${Number(sub.precio_cobrado).toFixed(2)}` : "—"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cliente: contacto, perfiles y acciones                               */
/* ------------------------------------------------------------------ */

function ClientCard({
  id,
  onOpenProfile,
  onNewSale,
  onEdit,
}: {
  id: string;
  onOpenProfile: (sub: SubscriptionWithDetails) => void;
  onNewSale: () => void;
  onEdit: (c: Client) => void;
}) {
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getClientDetail(id).then((c) => {
      if (cancelled) return;
      setClient(c);
      setLoaded(true);
    }).catch(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!client) {
    return loaded ? (
      <p className="py-10 text-center text-muted-foreground">No se encontró este cliente.</p>
    ) : (
      <CardSkeleton />
    );
  }

  const subs = client.suscripciones;
  const asClient = {
    id: client.id,
    nombre_completo: client.nombre,
    alias: client.alias,
    whatsapp: client.whatsapp,
    notas: client.notas,
    created_at: client.creado ?? "",
    updated_at: client.creado ?? "",
  } as Client;

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center pt-1 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/12 text-2xl font-semibold text-primary">
          {client.nombre.trim().charAt(0).toUpperCase()}
        </span>
        <h2 className="mt-2 text-title-2 text-foreground">{client.nombre}</h2>
        <p className="text-[15px] text-muted-foreground">
          {[client.alias, client.whatsapp].filter(Boolean).join(" · ") || "Sin WhatsApp"}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {client.whatsapp ? (
          <ActionButton icon={MessageCircle} label="WhatsApp" tone="whatsapp" href={getWhatsAppUrl(client.whatsapp, "")} />
        ) : (
          <ActionButton icon={MessageCircle} label="WhatsApp" disabled />
        )}
        <ActionButton icon={ShoppingBag} label="Vender" tone="primary" onClick={onNewSale} />
        <ActionButton icon={Pencil} label="Editar" onClick={() => onEdit(asClient)} />
        <Link
          href={`/clientes/${client.id}`}
          className="pressable flex h-[68px] flex-col items-center justify-center gap-1 rounded-2xl bg-secondary text-[12px] font-semibold text-foreground"
        >
          <ExternalLink className="h-5 w-5" strokeWidth={1.9} />
          Ficha
        </Link>
      </div>

      {client.notas && (
        <p className="rounded-2xl bg-amber-500/10 px-4 py-3 text-[14px] text-foreground">{client.notas}</p>
      )}

      <section>
        <h3 className="px-1 pb-1.5 text-footnote font-semibold tracking-wide text-muted-foreground uppercase">
          Perfiles · {subs.length}
        </h3>
        {subs.length === 0 ? (
          <p className="rounded-2xl bg-card px-4 py-4 text-muted-foreground shadow-card">Aún no tiene perfiles.</p>
        ) : (
          <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl bg-card shadow-card">
            {subs.map((s) => {
              const days = daysUntil(s.fecha_vencimiento);
              const due = dueLabel(days, s.estado, s.fecha_vencimiento);
              const p = platformOf(s);
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(s)}
                    className="pressable flex w-full items-center gap-3 px-4 py-3 text-left"
                  >
                    <PlatformMini plataforma={s.accounts?.plataforma} label={p} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium text-foreground">{p}</span>
                      <span className="block truncate text-footnote text-muted-foreground">
                        {s.nombre_perfil} · <span className={TONE[due.tone]}>{due.text}</span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/50" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function PlatformMini({ plataforma, label }: { plataforma?: string; label: string }) {
  const logo = plataforma ? getPlataformaLogo(plataforma) : null;
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-5 w-5 object-contain" />
      ) : (
        <span className="text-sm font-bold text-muted-foreground">{label.charAt(0)}</span>
      )}
    </span>
  );
}

function CardSkeleton() {
  return (
    <div className="space-y-4 py-2" aria-hidden>
      <div className="flex items-center gap-3.5">
        <div className="skeleton h-14 w-14 rounded-2xl" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-5 w-1/2 rounded" />
          <div className="skeleton h-4 w-1/3 rounded" />
        </div>
      </div>
      <div className="skeleton h-40 rounded-2xl" />
      <div className="skeleton h-[68px] rounded-2xl" />
    </div>
  );
}
