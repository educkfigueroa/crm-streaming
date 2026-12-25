"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  getToolName,
  isToolUIPart,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type UIMessage,
} from "ai";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUp,
  Check,
  Loader2,
  MessageCircle,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/motion";
import { invalidate } from "@/lib/client-cache";
import { haptic } from "@/lib/platform";
import { useBackToClose } from "@/hooks/useBackToClose";

const WRITE_TOOLS = new Set([
  "crearCliente",
  "crearSuscripcion",
  "renovarSuscripcion",
  "cambiarEstado",
  "eliminarSuscripcion",
]);

const RUNNING_LABEL: Record<string, string> = {
  buscarClientes: "Buscando clientes",
  buscarSuscripciones: "Revisando suscripciones",
  verVencimientos: "Revisando vencimientos",
  resumenIngresos: "Calculando ingresos",
  perfilesLibres: "Buscando perfiles libres",
  redactarWhatsApp: "Preparando mensajes",
  crearCliente: "Creando cliente",
  crearSuscripcion: "Creando suscripción",
  renovarSuscripcion: "Renovando",
  cambiarEstado: "Cambiando estado",
  eliminarSuscripcion: "Eliminando",
};

const ACTION_TITLE: Record<string, string> = {
  crearCliente: "Crear cliente",
  crearSuscripcion: "Crear suscripción",
  renovarSuscripcion: "Renovar suscripción",
  cambiarEstado: "Cambiar estado",
  eliminarSuscripcion: "Eliminar suscripción",
};

const SUGGESTIONS = [
  "¿Qué vence esta semana?",
  "Prepara recordatorios para los vencidos",
  "¿Cuánto gané este mes?",
  "¿Qué cuentas tienen perfiles libres?",
];

/* ---------- Texto con formato mínimo (negritas, listas, saltos de línea) ---------- */

function inline(text: string, keyBase: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((chunk, i) =>
    chunk.startsWith("**") && chunk.endsWith("**") ? (
      <strong key={`${keyBase}-${i}`} className="font-semibold">
        {chunk.slice(2, -2)}
      </strong>
    ) : (
      <span key={`${keyBase}-${i}`}>{chunk}</span>
    ),
  );
}

function RichText({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = (k: number) => {
    if (!list.length) return;
    blocks.push(
      <ul key={`ul-${k}`} className="my-1 list-disc space-y-0.5 pl-5">
        {list.map((li, i) => (
          <li key={i}>{inline(li, `li-${k}-${i}`)}</li>
        ))}
      </ul>,
    );
    list = [];
  };
  text.split("\n").forEach((line, i) => {
    const m = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (m) {
      list.push(m[1]);
      return;
    }
    flush(i);
    if (line.trim())
      blocks.push(<p key={`p-${i}`}>{inline(line, `p-${i}`)}</p>);
  });
  flush(-1);
  return <div className="space-y-1.5">{blocks}</div>;
}

/* ---------- Partes de herramienta ---------- */

type AnyToolPart = Extract<
  UIMessage["parts"][number],
  { toolCallId: string }
> & {
  state: string;
  input?: Record<string, unknown>;
  output?: unknown;
  errorText?: string;
  approval?: {
    id: string;
    approved?: boolean;
    isAutomatic?: boolean;
    reason?: string;
  };
};

function StatusChip({
  icon,
  text,
  tone = "muted",
}: {
  icon: React.ReactNode;
  text: string;
  tone?: "muted" | "good" | "bad";
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium",
        tone === "good" &&
          "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        tone === "bad" && "bg-red-500/10 text-red-700 dark:text-red-400",
        tone === "muted" && "bg-foreground/5 text-muted-foreground",
      )}
    >
      {icon}
      {text}
    </div>
  );
}

function detailLines(name: string, input: Record<string, unknown>): string[] {
  const lines: string[] = [];
  if (name === "renovarSuscripcion" && input.meses)
    lines.push(`${input.meses} ${input.meses === 1 ? "mes" : "meses"}`);
  if (name === "crearSuscripcion") {
    if (input.nombrePerfil) lines.push(`Perfil: ${input.nombrePerfil}`);
    if (input.meses)
      lines.push(`${input.meses} ${input.meses === 1 ? "mes" : "meses"}`);
    if (input.precio != null)
      lines.push(`Precio: S/ ${Number(input.precio).toFixed(2)}`);
    if (input.fechaInicio) lines.push(`Desde: ${input.fechaInicio}`);
  }
  if (name === "crearCliente") {
    if (input.nombre) lines.push(`Nombre: ${input.nombre}`);
    if (input.whatsapp) lines.push(`WhatsApp: ${input.whatsapp}`);
    if (input.alias) lines.push(`Alias: ${input.alias}`);
  }
  if (name === "cambiarEstado" && input.estado)
    lines.push(`Nuevo estado: ${input.estado}`);
  return lines;
}

function ConfirmCard({
  name,
  part,
  onRespond,
}: {
  name: string;
  part: AnyToolPart;
  onRespond: (id: string, approved: boolean) => void;
}) {
  const input = part.input ?? {};
  const destructive = name === "eliminarSuscripcion";
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={spring.gentle}
      className="rounded-2xl bg-card p-3.5 shadow-card ring-1 ring-foreground/5"
    >
      <p className="text-footnote font-medium uppercase tracking-wide text-muted-foreground">
        {ACTION_TITLE[name] ?? name}
      </p>
      <p className="mt-1 text-[15px] font-medium text-foreground">
        {String(input.resumen ?? "Acción propuesta por el asistente")}
      </p>
      {detailLines(name, input).length > 0 && (
        <p className="mt-0.5 text-footnote text-muted-foreground">
          {detailLines(name, input).join(" · ")}
        </p>
      )}
      {destructive && (
        <p className="mt-1 text-footnote font-medium text-red-600 dark:text-red-400">
          No se puede deshacer.
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => part.approval && onRespond(part.approval.id, false)}
          className="pressable h-10 rounded-xl bg-secondary text-sm font-semibold text-foreground"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => part.approval && onRespond(part.approval.id, true)}
          className={cn(
            "pressable h-10 rounded-xl text-sm font-semibold",
            destructive
              ? "bg-red-600 text-white"
              : "bg-primary text-primary-foreground",
          )}
        >
          {destructive ? "Eliminar" : "Confirmar"}
        </button>
      </div>
    </motion.div>
  );
}

function WhatsAppDrafts({ output }: { output: unknown }) {
  const mensajes =
    (
      output as {
        mensajes?: {
          suscripcionId: string;
          cliente: string;
          enlace: string | null;
          tipo: string;
        }[];
      }
    )?.mensajes ?? [];
  if (!mensajes.length) return null;
  return (
    <div className="space-y-1.5">
      {mensajes.map((m) => (
        <div
          key={m.suscripcionId}
          className="flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 shadow-card"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">
              {m.cliente}
            </p>
            <p className="text-[12px] text-muted-foreground">
              {m.tipo === "vencida" ? "Aviso de vencida" : "Recordatorio"}
            </p>
          </div>
          {m.enlace ? (
            <a
              href={m.enlace}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-emerald-500 px-3 text-[13px] font-semibold text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" /> Enviar
            </a>
          ) : (
            <span className="text-[12px] text-muted-foreground">
              Sin WhatsApp
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function ToolPart({
  part,
  onRespond,
}: {
  part: AnyToolPart;
  onRespond: (id: string, approved: boolean) => void;
}) {
  const name = getToolName(part as Parameters<typeof getToolName>[0]) as string;
  const isWrite = WRITE_TOOLS.has(name);

  switch (part.state) {
    case "input-streaming":
    case "input-available":
      return (
        <StatusChip
          icon={<Loader2 className="h-3 w-3 animate-spin" />}
          text={`${RUNNING_LABEL[name] ?? name}…`}
        />
      );
    case "approval-requested":
      if (part.approval?.isAutomatic) return null;
      return <ConfirmCard name={name} part={part} onRespond={onRespond} />;
    case "approval-responded":
      return part.approval?.approved ? (
        <StatusChip
          icon={<Loader2 className="h-3 w-3 animate-spin" />}
          text={`${RUNNING_LABEL[name] ?? name}…`}
        />
      ) : (
        <StatusChip icon={<X className="h-3 w-3" />} text="Cancelado" />
      );
    case "output-denied":
      return <StatusChip icon={<X className="h-3 w-3" />} text="Cancelado" />;
    case "output-error":
      return (
        <StatusChip
          icon={<X className="h-3 w-3" />}
          text="No se pudo completar"
          tone="bad"
        />
      );
    case "output-available": {
      if (name === "redactarWhatsApp")
        return <WhatsAppDrafts output={part.output} />;
      if (!isWrite) return null;
      const ok = (part.output as { ok?: boolean })?.ok !== false;
      return ok ? (
        <StatusChip
          icon={<Check className="h-3 w-3" />}
          text={`${ACTION_TITLE[name] ?? "Acción"}: hecho`}
          tone="good"
        />
      ) : (
        <StatusChip
          icon={<X className="h-3 w-3" />}
          text="No se pudo completar"
          tone="bad"
        />
      );
    }
    default:
      return null;
  }
}

/* ---------- Dictado por voz ---------- */

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    (new () => SpeechRecognitionLike) | null;
}

/* ---------- Panel ---------- */

export function AssistantPanel() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const speechSupported = useMemo(() => !!getSpeechRecognition(), []);

  const {
    messages,
    sendMessage,
    addToolApprovalResponse,
    status,
    error,
    stop,
    setMessages,
    clearError,
  } = useChat({
    transport: new DefaultChatTransport({ api: "/api/assistant" }),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    onFinish: ({ message }) => {
      // Si se cambiaron datos, refrescar lo que se ve en pantalla.
      const changed = message.parts.some(
        (p) =>
          isToolUIPart(p) &&
          WRITE_TOOLS.has(getToolName(p) as string) &&
          p.state === "output-available",
      );
      if (changed) {
        invalidate("subscriptions", "clients", "accounts");
        router.refresh();
      }
    },
  });

  const busy = status === "submitted" || status === "streaming";

  const send = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t || busy) return;
      clearError();
      sendMessage({ text: t });
      setInput("");
    },
    [busy, clearError, sendMessage],
  );

  // Atajo ⌘J / Ctrl+J
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Abrir desde una notificación: /?asistente=hoy
  const openParam = searchParams.get("asistente");
  const [handledParam, setHandledParam] = useState<string | null>(null);
  if (openParam && openParam !== handledParam) {
    // Ajuste de estado durante el render (patrón recomendado por React en vez de un efecto).
    setHandledParam(openParam);
    setOpen(true);
  }
  useEffect(() => {
    if (!openParam) return;
    if (openParam === "hoy" && messages.length === 0) {
      sendMessage({ text: "¿Qué tengo pendiente hoy?" });
    }
    router.replace(window.location.pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openParam]);

  // Bajar al último mensaje
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, status]);

  useEffect(() => {
    if (open) setTimeout(() => textareaRef.current?.focus(), 250);
  }, [open]);

  const toggleVoice = () => {
    const SR = getSpeechRecognition();
    if (!SR) return;
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const rec = new SR();
    rec.lang = "es-PE";
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      const text = Array.from(e.results)
        .map((r) => r[0]?.transcript ?? "")
        .join("");
      setInput(text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  useBackToClose(open, () => setOpen(false));

  const respond = (id: string, approved: boolean) => {
    if (approved) haptic();
    addToolApprovalResponse({ id, approved });
  };

  return (
    <>
      {/* Botón flotante */}
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            transition={spring.snappy}
            onClick={() => setOpen(true)}
            aria-label="Abrir asistente (⌘J)"
            className="fixed right-4 bottom-[calc(5.25rem+var(--safe-bottom,0px))] z-40 flex h-14 w-14 items-center justify-center rounded-full android:bottom-[calc(6.25rem+var(--safe-bottom,0px))] android:rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-black/20 md:right-6 md:bottom-6"
          >
            <Sparkles className="h-6 w-6" strokeWidth={1.8} />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-50 bg-black/30 md:bg-transparent"
              aria-hidden
            />
            <motion.section
              key="panel"
              role="dialog"
              aria-label="Asistente"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 420, damping: 40 }}
              className="fixed inset-x-0 top-[calc(var(--safe-top,0px)+2.5rem)] bg-background bottom-0 z-50 flex flex-col overflow-hidden rounded-t-[28px] shadow-2xl ring-1 ring-foreground/5 md:inset-x-auto md:top-4 md:right-4 md:bottom-4 md:w-[420px] md:rounded-2xl"
            >
              {/* Encabezado */}
              <div className="hairline-b flex h-14 shrink-0 items-center gap-2 px-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <Sparkles className="h-4 w-4" strokeWidth={2} />
                </div>
                <p className="flex-1 text-headline text-foreground">
                  Asistente
                </p>
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      stop();
                      setMessages([]);
                      clearError();
                    }}
                    aria-label="Nueva conversación"
                    className="pressable flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/5"
                  >
                    <RotateCcw
                      className="h-[18px] w-[18px]"
                      strokeWidth={1.8}
                    />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Cerrar asistente"
                  className="pressable flex h-9 w-9 items-center justify-center rounded-full bg-foreground/5 text-muted-foreground"
                >
                  <X className="h-[18px] w-[18px]" strokeWidth={2} />
                </button>
              </div>

              {/* Mensajes */}
              <div
                ref={scrollRef}
                className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4"
              >
                {messages.length === 0 && (
                  <div className="flex h-full flex-col justify-end gap-2 pb-2">
                    <p className="text-title-2 text-foreground">
                      ¿En qué te ayudo?
                    </p>
                    <p className="text-footnote text-muted-foreground">
                      Consulto tus clientes y suscripciones, preparo mensajes de
                      WhatsApp y hago cambios cuando tú los confirmas.
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => send(s)}
                          className="pressable rounded-full bg-card px-3.5 py-2 text-left text-[13.5px] text-foreground shadow-card"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={cn(
                      "flex flex-col gap-2",
                      m.role === "user" ? "items-end" : "items-start",
                    )}
                  >
                    {m.parts.map((part, i) => {
                      if (part.type === "text") {
                        if (!part.text.trim()) return null;
                        return m.role === "user" ? (
                          <div
                            key={i}
                            className="max-w-[85%] whitespace-pre-wrap rounded-[20px] rounded-br-md bg-primary px-3.5 py-2 text-[15px] text-primary-foreground"
                          >
                            {part.text}
                          </div>
                        ) : (
                          <div
                            key={i}
                            className="max-w-[92%] text-[15px] leading-relaxed text-foreground"
                          >
                            <RichText text={part.text} />
                          </div>
                        );
                      }
                      if (isToolUIPart(part)) {
                        return (
                          <div key={i} className="w-full max-w-[92%]">
                            <ToolPart
                              part={part as unknown as AnyToolPart}
                              onRespond={respond}
                            />
                          </div>
                        );
                      }
                      return null;
                    })}
                  </div>
                ))}

                {status === "submitted" && (
                  <div className="flex gap-1 px-1" aria-label="Pensando">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="h-2 w-2 rounded-full bg-muted-foreground/50"
                        animate={{ opacity: [0.3, 1, 0.3] }}
                        transition={{
                          duration: 1,
                          repeat: Infinity,
                          delay: i * 0.15,
                        }}
                      />
                    ))}
                  </div>
                )}

                {error && (
                  <div className="rounded-xl bg-red-500/10 px-3 py-2 text-footnote text-red-700 dark:text-red-400">
                    {error.message.includes("IA_SIN_SALDO")
                      ? "El asistente no tiene saldo de IA activo. Activa el crédito de AI Gateway en Vercel (requiere registrar una tarjeta) y vuelve a intentarlo."
                      : error.message.includes("429") || error.message.includes("IA_LIMITE")
                        ? "Demasiados mensajes seguidos. Espera un minuto."
                        : "No pude responder. Revisa tu conexión e inténtalo de nuevo."}
                  </div>
                )}
              </div>

              {/* Entrada */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
                className="hairline-t shrink-0 px-3 pt-2.5"
                style={{
                  paddingBottom: "calc(0.75rem + var(--safe-bottom, 0px))",
                }}
              >
                <div className="flex items-end gap-2 rounded-[22px] bg-card px-2 py-1.5 shadow-card ring-1 ring-foreground/5">
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={toggleVoice}
                      aria-label={
                        listening ? "Detener dictado" : "Dictar por voz"
                      }
                      className={cn(
                        "pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                        listening
                          ? "bg-red-500 text-white"
                          : "text-muted-foreground hover:bg-foreground/5",
                      )}
                    >
                      <Mic className="h-[18px] w-[18px]" strokeWidth={1.8} />
                    </button>
                  )}
                  <textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing
                      ) {
                        e.preventDefault();
                        send(input);
                      }
                    }}
                    rows={1}
                    placeholder={
                      listening ? "Escuchando…" : "Escribe o dicta una tarea"
                    }
                    className="max-h-32 min-h-9 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
                  />
                  {busy ? (
                    <button
                      type="button"
                      onClick={() => stop()}
                      aria-label="Detener respuesta"
                      className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background"
                    >
                      <Square className="h-3.5 w-3.5" fill="currentColor" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      aria-label="Enviar"
                      className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
                    >
                      <ArrowUp
                        className="h-[18px] w-[18px]"
                        strokeWidth={2.4}
                      />
                    </button>
                  )}
                </div>
              </form>
            </motion.section>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
