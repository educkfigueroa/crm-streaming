"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  UserPlus,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createSale,
  getSaleOptions,
  type SaleAccount,
  type SaleClient,
} from "@/lib/actions/sales";
import { getSuggestedPrice } from "@/lib/actions/subscriptions";
import { cachedFetch, invalidate, peek } from "@/lib/client-cache";
import { getPlataformaLogo } from "@/lib/constants";
import { haptic } from "@/lib/platform";
import { ease } from "@/lib/motion";
import { cn, formatDateOnly } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Contexto: cualquier botón de la app puede abrir "Nueva venta"        */
/* ------------------------------------------------------------------ */

const NewSaleContext = createContext<{ openSale: (clientId?: string) => void }>(
  {
    openSale: () => {},
  },
);

export function useNewSale() {
  return useContext(NewSaleContext);
}

export function NewSaleProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [presetClient, setPresetClient] = useState<string | undefined>();
  const [session, setSession] = useState(0);

  const openSale = useCallback((clientId?: string) => {
    setPresetClient(clientId);
    setSession((s) => s + 1); // estado limpio en cada apertura
    setOpen(true);
  }, []);

  return (
    <NewSaleContext.Provider value={{ openSale }}>
      {children}
      <NewSaleSheet
        key={session}
        open={open}
        onOpenChange={setOpen}
        presetClientId={presetClient}
      />
    </NewSaleContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Hoja de 3 pasos                                                      */
/* ------------------------------------------------------------------ */

type Step = 1 | 2 | 3;
type ClientChoice =
  | { id: string; nombre: string }
  | { nuevo: true; nombre: string; whatsapp: string };

const MESES = [1, 2, 3, 6, 12];
const KEY = "sale-options";

function firstName(nombre: string) {
  return nombre.trim().split(/\s+/)[0] ?? nombre;
}

type Options = { clients: SaleClient[]; accounts: SaleAccount[] };

export function NewSaleSheet({
  open,
  onOpenChange,
  presetClientId,
  preloaded,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  presetClientId?: string;
  /** Datos ya cargados (para vistas previas); si se pasan, no se consulta el servidor. */
  preloaded?: Options;
}) {
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const [options, setOptions] = useState<Options | undefined>(
    () => preloaded ?? peek<Options>(KEY),
  );
  const [step, setStep] = useState<Step>(presetClientId ? 2 : 1);
  const [dir, setDir] = useState(1);
  const [query, setQuery] = useState("");
  const [newWhatsapp, setNewWhatsapp] = useState("");
  const [client, setClient] = useState<ClientChoice | null>(null);
  const [platform, setPlatform] = useState<string | null>(null);
  const [cuentaId, setCuentaId] = useState("");
  const [perfil, setPerfil] = useState("");
  const [meses, setMeses] = useState(1);
  const [precio, setPrecio] = useState("");
  const [saving, setSaving] = useState(false);

  // Cargar clientes y cuentas al abrir
  useEffect(() => {
    if (!open || preloaded) return;
    let alive = true;
    cachedFetch(KEY, getSaleOptions).then((o) => {
      if (!alive) return;
      setOptions(o);
      if (presetClientId) {
        const c = o.clients.find((x) => x.id === presetClientId);
        if (c) {
          setClient({ id: c.id, nombre: c.nombre });
          setPerfil(firstName(c.nombre));
        } else {
          setStep(1);
        }
      }
    });
    return () => {
      alive = false;
    };
  }, [open, presetClientId, preloaded]);

  const go = (to: Step) => {
    setDir(to > step ? 1 : -1);
    setStep(to);
  };

  const filtered = useMemo(() => {
    const list = options?.clients ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 8);
    return list
      .filter(
        (c) =>
          c.nombre.toLowerCase().includes(q) ||
          (c.alias ?? "").toLowerCase().includes(q) ||
          (c.whatsapp ?? "").includes(q),
      )
      .slice(0, 8);
  }, [options, query]);

  // Plataformas con perfiles libres
  const platforms = useMemo(() => {
    const map = new Map<
      string,
      { value: string; label: string; libres: number; cuentas: SaleAccount[] }
    >();
    for (const a of options?.accounts ?? []) {
      if (a.libres <= 0) continue;
      const p = map.get(a.plataforma) ?? {
        value: a.plataforma,
        label: a.label,
        libres: 0,
        cuentas: [],
      };
      p.libres += a.libres;
      p.cuentas.push(a);
      map.set(a.plataforma, p);
    }
    return [...map.values()].sort((x, y) => x.label.localeCompare(y.label));
  }, [options]);

  const cuentasDePlataforma =
    platforms.find((p) => p.value === platform)?.cuentas ?? [];

  const pickClient = (c: ClientChoice) => {
    setClient(c);
    setPerfil(firstName(c.nombre));
    go(2);
  };

  const pickPlatform = (value: string) => {
    setPlatform(value);
    // Llenar primero las cuentas casi completas: la que tiene menos perfiles libres.
    const cuentas = platforms.find((p) => p.value === value)?.cuentas ?? [];
    const best = [...cuentas].sort((a, b) => a.libres - b.libres)[0];
    setCuentaId(best?.id ?? "");
    go(3);
    if (best && client && "id" in client) {
      getSuggestedPrice(client.id, best.id).then((p) => {
        if (p != null) setPrecio((prev) => prev || String(p));
      });
    }
  };

  const submit = async () => {
    if (!client || !cuentaId) return;
    setSaving(true);
    const result = await createSale({
      cliente:
        "id" in client
          ? { id: client.id }
          : { nombre: client.nombre, whatsapp: client.whatsapp || null },
      cuentaId,
      nombrePerfil: perfil,
      meses,
      precio: precio.trim() === "" ? null : Number(precio),
    });
    setSaving(false);
    if (result.error || !result.success) {
      toast.error(result.error ?? "No se pudo registrar la venta");
      return;
    }
    haptic([10, 40, 10]);
    invalidate(KEY, "subscriptions", "clients", "accounts");
    onOpenChange(false);
    router.refresh();
    const vence = result.vence
      ? formatDateOnly(result.vence, "es-PE", {
          day: "numeric",
          month: "short",
        })
      : "";
    toast.success(`Venta registrada${vence ? ` · vence el ${vence}` : ""}`, {
      action: result.clienteId
        ? {
            label: "Ver cliente",
            onClick: () => router.push(`/clientes/${result.clienteId}`),
          }
        : undefined,
    });
  };

  const title =
    step === 1
      ? "¿Para quién es?"
      : step === 2
        ? "¿Qué plataforma?"
        : "Confirma la venta";
  const canBack = step > 1 && !(step === 2 && presetClientId && client);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[88dvh] gap-0 overflow-hidden p-0 sm:max-w-md"
        showCloseButton={false}
        initialFocus={step === 1 ? searchRef : undefined}
      >
        {/* Encabezado */}
        <div className="flex items-center gap-2 px-4 pt-4 pb-3 max-sm:pt-6">
          {canBack ? (
            <button
              type="button"
              onClick={() => go((step - 1) as Step)}
              aria-label="Paso anterior"
              className="pressable -ml-1 flex h-9 w-9 items-center justify-center rounded-full text-primary"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={2.2} />
            </button>
          ) : null}
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-headline">{title}</DialogTitle>
            <DialogDescription className="text-footnote">
              Nueva venta · paso {step} de 3
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="pressable rounded-full px-3 py-1.5 text-sm font-medium text-primary"
          >
            Cancelar
          </button>
        </div>
        {/* Progreso */}
        <div className="mx-4 mb-2 h-1 overflow-hidden rounded-full bg-secondary">
          <motion.div
            className="h-full rounded-full bg-primary"
            animate={{ width: `${(step / 3) * 100}%` }}
            transition={{ duration: 0.45, ease: ease.ios }}
          />
        </div>

        <div className="relative min-h-[320px] overflow-y-auto overscroll-contain">
          {!options ? (
            <div className="flex h-[320px] items-center justify-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : (
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={step}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ x: d * 40, opacity: 0 }),
                  center: { x: 0, opacity: 1 },
                  exit: (d: number) => ({ x: d * -40, opacity: 0 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.32, ease: ease.ios }}
                className="px-4 pb-5"
              >
                {step === 1 && (
                  <div className="space-y-3">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        ref={searchRef}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Buscar o escribir un nombre nuevo"
                        className="h-11 w-full rounded-xl bg-secondary pr-3 pl-10 text-[15px] text-foreground outline-none placeholder:text-muted-foreground focus:ring-4 focus:ring-ring/15"
                      />
                    </div>
                    <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl bg-card shadow-card">
                      {filtered.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() =>
                              pickClient({ id: c.id, nombre: c.nombre })
                            }
                            className="pressable flex w-full items-center gap-3 px-4 py-3 text-left"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/12 text-sm font-semibold text-primary">
                              {c.nombre.charAt(0).toUpperCase()}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[15px] font-medium text-foreground">
                                {c.nombre}
                              </span>
                              {(c.alias || c.whatsapp) && (
                                <span className="block truncate text-footnote text-muted-foreground">
                                  {[c.alias, c.whatsapp]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              )}
                            </span>
                            <ChevronRight className="h-4 w-4 text-muted-foreground/60" />
                          </button>
                        </li>
                      ))}
                      {filtered.length === 0 && !query.trim() && (
                        <li className="px-4 py-6 text-center text-footnote text-muted-foreground">
                          Aún no tienes clientes.
                        </li>
                      )}
                    </ul>
                    {query.trim().length >= 2 && (
                      <div className="space-y-2 rounded-2xl bg-card p-3 shadow-card">
                        <p className="flex items-center gap-2 text-[15px] font-medium text-foreground">
                          <UserPlus className="h-4 w-4 text-primary" /> Cliente
                          nuevo: «{query.trim()}»
                        </p>
                        <input
                          value={newWhatsapp}
                          onChange={(e) => setNewWhatsapp(e.target.value)}
                          inputMode="tel"
                          placeholder="WhatsApp (opcional), ej. 51987654321"
                          className="h-11 w-full rounded-xl bg-secondary px-3.5 text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            pickClient({
                              nuevo: true,
                              nombre: query.trim(),
                              whatsapp: newWhatsapp,
                            })
                          }
                          className="pressable h-11 w-full rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground"
                        >
                          Continuar con cliente nuevo
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-3">
                    {client && (
                      <p className="text-footnote text-muted-foreground">
                        Para{" "}
                        <span className="font-semibold text-foreground">
                          {client.nombre}
                        </span>
                      </p>
                    )}
                    {platforms.length === 0 ? (
                      <div className="rounded-2xl bg-card px-4 py-8 text-center text-footnote text-muted-foreground shadow-card">
                        No hay perfiles libres. Agrega una cuenta o amplía sus
                        perfiles en Cuentas.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        {platforms.map((p) => {
                          const logo = getPlataformaLogo(p.value);
                          return (
                            <button
                              key={p.value}
                              type="button"
                              onClick={() => pickPlatform(p.value)}
                              className="pressable flex flex-col items-start gap-2 rounded-2xl bg-card p-3.5 text-left shadow-card"
                            >
                              {logo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={logo}
                                  alt=""
                                  className="h-7 w-auto max-w-[90px] object-contain"
                                />
                              ) : (
                                <span className="h-7" />
                              )}
                              <span className="text-[14px] font-semibold leading-tight text-foreground">
                                {p.label}
                              </span>
                              <span className="text-footnote text-emerald-600 dark:text-emerald-400">
                                {p.libres}{" "}
                                {p.libres === 1
                                  ? "perfil libre"
                                  : "perfiles libres"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {step === 3 && client && (
                  <div className="space-y-4">
                    <p className="text-footnote text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        {client.nombre}
                      </span>
                      {"nuevo" in client ? " (nuevo)" : ""} ·{" "}
                      {platforms.find((p) => p.value === platform)?.label}
                    </p>

                    <label className="block space-y-1.5">
                      <span className="text-footnote font-medium text-muted-foreground">
                        Cuenta
                      </span>
                      <select
                        value={cuentaId}
                        onChange={(e) => setCuentaId(e.target.value)}
                        className="h-11 w-full rounded-xl bg-secondary px-3 text-[15px] text-foreground outline-none"
                      >
                        {cuentasDePlataforma.map((a) => (
                          <option key={a.id} value={a.id}>
                            {(a.correo ?? "Sin correo") +
                              ` — ${a.libres} libre${a.libres === 1 ? "" : "s"}`}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-footnote font-medium text-muted-foreground">
                        Nombre del perfil
                      </span>
                      <input
                        value={perfil}
                        onChange={(e) => setPerfil(e.target.value)}
                        className="h-11 w-full rounded-xl bg-secondary px-3.5 text-[15px] text-foreground outline-none"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="text-footnote font-medium text-muted-foreground">
                        Duración
                      </span>
                      <div
                        className="grid grid-cols-5 gap-1 rounded-xl bg-secondary p-1"
                        role="radiogroup"
                        aria-label="Meses"
                      >
                        {MESES.map((m) => (
                          <button
                            key={m}
                            type="button"
                            role="radio"
                            aria-checked={meses === m}
                            onClick={() => setMeses(m)}
                            className={cn(
                              "h-9 rounded-lg text-sm font-semibold transition-colors",
                              meses === m
                                ? "bg-card text-foreground shadow-card"
                                : "text-muted-foreground",
                            )}
                          >
                            {m === 12 ? "1 año" : `${m} m`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-footnote font-medium text-muted-foreground">
                        Precio cobrado (S/)
                      </span>
                      <input
                        value={precio}
                        onChange={(e) =>
                          setPrecio(e.target.value.replace(/[^\d.]/g, ""))
                        }
                        inputMode="decimal"
                        placeholder="0.00"
                        className="h-11 w-full rounded-xl bg-secondary px-3.5 text-[15px] tabular-nums text-foreground outline-none"
                      />
                    </label>

                    <button
                      type="button"
                      disabled={saving || !perfil.trim() || !cuentaId}
                      onClick={submit}
                      className="pressable flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[16px] font-semibold text-primary-foreground disabled:opacity-50"
                    >
                      {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                      Registrar venta
                    </button>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
