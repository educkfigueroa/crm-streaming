"use client";

import { Fragment, useMemo, useState, useOptimistic } from "react";
import Image from "next/image";
import {
  Trash2,
  Edit,
  RotateCw,
  Send,
  Key,
  Bell,
  AlertTriangle,
  Check,
  Copy,
  X,
  ChevronRight,
  Inbox,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn, formatDateOnly, parseDateOnly } from "@/lib/utils";
import { MONEDA, getPlataformaByValue, getPlataformaLogo, getPlatformColorClasses, isIptv } from "@/lib/constants";
import {
  generateWelcomeMessage,
  generatePasswordUpdateMessage,
  generateRenewalMessage,
  generateExpiryMessage,
  generateExpiryNoticeMessage,
  getWhatsAppUrl,
} from "@/lib/whatsapp";
import { SubscriptionForm } from "./SubscriptionForm";
import { FilterBar } from "./FilterBar";
import {
  deleteSubscription,
  renewSubscription,
  undoRenewal,
  type RenewalSnapshot,
} from "@/lib/actions/subscriptions";
import type { SubscriptionWithDetails } from "@/types";
import { useConfirm } from "@/components/shared/useConfirm";

interface SubscriptionsTableProps {
  subscriptions: SubscriptionWithDetails[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filterEstado: string;
  onEstadoChange: (v: string) => void;
  filterPlataforma?: string;
  onPlataformaChange?: (v: string) => void;
  plataformas?: Array<{ value: string; label: string }>;
  onDataChange?: () => void;
  onCreate?: () => void;
}

function getStatusColor(estado: string) {
  switch (estado) {
    case "Activo":
      return "bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/20";
    case "Por Vencer":
      return "bg-amber-500/10 text-amber-500 dark:text-amber-400 border-amber-500/20";
    case "Vencido":
      return "bg-red-500/10 text-red-500 dark:text-red-400 border-red-500/20";
    case "Suspendido":
      return "bg-muted text-muted-foreground border-border";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function getDaysUntilExpiry(fechaVencimiento: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = parseDateOnly(fechaVencimiento);
  return Math.round((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function getCalculatedEstado(fechaVencimiento: string): string {
  const days = getDaysUntilExpiry(fechaVencimiento);
  if (days <= 0) return "Vencido";
  if (days <= 7) return "Por Vencer";
  return "Activo";
}

function getCredenciales(sub: SubscriptionWithDetails): { correo: string; contraseña: string } {
  const account = sub.accounts;
  if (!account) return { correo: "", contraseña: "" };
  if (isIptv(account.plataforma)) {
    return {
      correo: sub.nombre_perfil || account.usuario_xtream || "",
      contraseña: sub.pin_perfil || account.contraseña || "",
    };
  }
  return { correo: account.correo || "", contraseña: account.contraseña || "" };
}

function formatDate(value: string): string {
  return formatDateOnly(value);
}

function getClientName(sub: SubscriptionWithDetails): string {
  return (sub.clients as { nombre_completo?: string })?.nombre_completo ?? "Sin cliente";
}

function getWhatsAppPhone(sub: SubscriptionWithDetails): string {
  return (sub.clients as { whatsapp?: string })?.whatsapp || "";
}

interface SubscriptionGroup {
  name: string;
  items: SubscriptionWithDetails[];
  target: SubscriptionWithDetails;
  minDays: number;
  minDate: string;
  worstEstado: string;
  plataformas: Array<{ label: string; color?: string }>;
}

function GroupActionButtons({
  group,
  onRenew,
  onWhatsApp,
}: {
  group: SubscriptionGroup;
  onRenew: (ids: string[]) => void;
  onWhatsApp: (url: string) => void;
}) {
  const withPhone = group.items.filter((sub) => getWhatsAppPhone(sub));
  const hasPhone = withPhone.length > 0;
  const cls =
    "h-6 w-6 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors shrink-0";

  const sendCredentials = () => {
    withPhone.forEach((sub) =>
      onWhatsApp(getWhatsAppUrl(getWhatsAppPhone(sub), generateWelcomeMessage(sub)))
    );
  };

  const renewAll = () => {
    onRenew(group.items.map((sub) => sub.id));
  };

  const sendExpiryNotice = () => {
    const byPhone = new Map<string, SubscriptionWithDetails[]>();
    for (const sub of group.items) {
      const phone = getWhatsAppPhone(sub);
      if (!phone) continue;
      if (!byPhone.has(phone)) byPhone.set(phone, []);
      byPhone.get(phone)!.push(sub);
    }
    byPhone.forEach((subs, phone) =>
      onWhatsApp(getWhatsAppUrl(phone, generateExpiryNoticeMessage(subs)))
    );
  };

  const phoneCount = withPhone.length;
  const clientsWithPhone = new Set(withPhone.map((sub) => getWhatsAppPhone(sub))).size;

  return (
    <div
      className="flex items-center gap-0.5 shrink-0 rounded-lg border border-border/60 bg-muted/40 p-0.5"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        title={
          hasPhone
            ? `Enviar credenciales (${phoneCount} ${phoneCount === 1 ? "suscripción" : "suscripciones"} con teléfono)`
            : "Sin teléfono disponible en este perfil"
        }
        disabled={!hasPhone}
        onClick={sendCredentials}
        className={cn(cls, !hasPhone && "opacity-40 pointer-events-none")}
      >
        <Send className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
      </button>
      <button
        type="button"
        title={`Renovar las ${group.items.length} ${group.items.length === 1 ? "suscripción" : "suscripciones"}`}
        onClick={renewAll}
        className={cls}
      >
        <RotateCw className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />
      </button>
      <button
        type="button"
        title={
          hasPhone
            ? `Aviso de vencimiento (${clientsWithPhone} ${clientsWithPhone === 1 ? "cliente" : "clientes"})`
            : "Sin teléfono disponible en este perfil"
        }
        disabled={!hasPhone}
        onClick={sendExpiryNotice}
        className={cn(cls, !hasPhone && "opacity-40 pointer-events-none")}
      >
        <AlertTriangle className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
      </button>
    </div>
  );
}

/* ---------- Detalles (panel desktop y sheet mobile) ---------- */

interface DetailsPanelProps {
  sub: SubscriptionWithDetails;
  copiedId: string | null;
  onCopy: (text: string, id: string) => void;
  onRenew: (id: string) => void;
  onEdit: (sub: SubscriptionWithDetails) => void;
  onDelete: (id: string) => void;
  onWhatsApp: (url: string) => void;
  onClose: () => void;
}

function FieldRow({
  label,
  value,
  onCopy,
  copied,
}: {
  label: string;
  value: string;
  onCopy?: () => void;
  copied?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-background/50 px-3 py-2">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">{label}</p>
        <p className="text-xs font-mono text-foreground truncate">{value}</p>
      </div>
      {onCopy && (
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-muted-foreground hover:text-foreground shrink-0"
          onClick={onCopy}
        >
          {copied ? (
            <Check className="h-3 w-3 text-emerald-500 dark:text-emerald-400" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
        </Button>
      )}
    </div>
  );
}

function MiniStat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border/50 bg-background/50 p-2 text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("text-xs font-semibold", highlight ? "text-amber-500 dark:text-amber-400" : "text-foreground")}>
        {value}
      </p>
    </div>
  );
}

function DetailsPanel({
  sub,
  copiedId,
  onCopy,
  onRenew,
  onEdit,
  onDelete,
  onWhatsApp,
  onClose,
}: DetailsPanelProps) {
  const plataforma = sub.accounts ? getPlataformaByValue(sub.accounts.plataforma) : null;
  const colorKey = plataforma?.color ?? "slate";
  const { correo, contraseña } = getCredenciales(sub);
  const phone = getWhatsAppPhone(sub);
  const clientName = getClientName(sub);
  const initials = (plataforma?.label ?? "N/A").split(" ")[0].slice(0, 3).toUpperCase();
  const logo = sub.accounts ? getPlataformaLogo(sub.accounts.plataforma) : null;
  const days = getDaysUntilExpiry(sub.fecha_vencimiento);
  const estado = sub.estadoCalculado || getCalculatedEstado(sub.fecha_vencimiento);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">Detalles de la suscripción</h3>
        <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/50 p-3.5">
        {logo ? (
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border/40 bg-white p-1">
            <Image src={logo} alt={plataforma?.label ?? ""} fill className="object-contain p-1" />
          </div>
        ) : (
          <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xs font-bold", getPlatformColorClasses(colorKey).badge)}>
            {initials}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{sub.nombre_perfil}</p>
          <p className="truncate text-xs text-muted-foreground">
            {plataforma?.label ?? sub.accounts?.plataforma ?? "N/A"} · {clientName}
          </p>
        </div>
        <Badge
          variant="outline"
          className={`${getStatusColor(estado)} text-xs shrink-0`}
        >
          {estado}
        </Badge>
      </div>

      <div className="space-y-2">
        <FieldRow
          label="Correo"
          value={correo || "-"}
          onCopy={correo ? () => onCopy(correo, `d-correo-${sub.id}`) : undefined}
          copied={copiedId === `d-correo-${sub.id}`}
        />
        <FieldRow
          label="Contraseña"
          value={contraseña ? "********" : "-"}
          onCopy={contraseña ? () => onCopy(contraseña, `d-pass-${sub.id}`) : undefined}
          copied={copiedId === `d-pass-${sub.id}`}
        />
        {sub.pin_perfil && (
          <FieldRow
            label="Pin"
            value="********"
            onCopy={() => onCopy(sub.pin_perfil!, `d-pin-${sub.id}`)}
            copied={copiedId === `d-pin-${sub.id}`}
          />
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <MiniStat
          label="Precio cobrado"
          value={sub.precio_cobrado ? `${MONEDA} ${sub.precio_cobrado.toFixed(2)}` : "-"}
        />
        <MiniStat label="Inicio" value={sub.fecha_inicio ? formatDate(sub.fecha_inicio) : "-"} />
        <MiniStat label="Vence" value={formatDate(sub.fecha_vencimiento)} highlight={days <= 5} />
      </div>

      {phone && (
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
            Acciones de WhatsApp
          </p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => onWhatsApp(getWhatsAppUrl(phone, generateWelcomeMessage(sub)))}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-accent transition-colors"
            >
              <Send className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
              Enviar credenciales
            </button>
            <button
              type="button"
              onClick={() => onWhatsApp(getWhatsAppUrl(phone, generatePasswordUpdateMessage(sub)))}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-accent transition-colors"
            >
              <Key className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
              Actualizar contraseña
            </button>
            <button
              type="button"
              onClick={() => onWhatsApp(getWhatsAppUrl(phone, generateRenewalMessage(sub)))}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-accent transition-colors"
            >
              <Bell className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />
              Recordar renovación
            </button>
            <button
              type="button"
              onClick={() => onWhatsApp(getWhatsAppUrl(phone, generateExpiryMessage(sub)))}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-foreground hover:bg-accent transition-colors"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
              Aviso de vencimiento
            </button>
          </div>
        </div>
      )}

      <div className="h-px bg-border/50" />

      <div className="grid grid-cols-2 gap-2">
        <Button className="h-9 w-full" onClick={() => onRenew(sub.id)}>
          <RotateCw className="h-3.5 w-3.5 mr-1.5" />
          Renovar
        </Button>
        <Button variant="outline" className="h-9 w-full" onClick={() => onEdit(sub)}>
          <Edit className="h-3.5 w-3.5 mr-1.5" />
          Editar
        </Button>
      </div>
      <Button
        variant="ghost"
        className="h-9 w-full text-red-500 hover:text-red-500 hover:bg-red-500/10"
        onClick={() => onDelete(sub.id)}
      >
        <Trash2 className="h-3.5 w-3.5 mr-1.5" />
        Eliminar
      </Button>

      <p className="text-xs text-muted-foreground">
        Sugerencia: el estado se marca &quot;Por Vencer&quot; cuando quedan 7 días o menos.
      </p>
    </div>
  );
}

/* ---------- Tabla principal ---------- */

export function SubscriptionsTable({
  subscriptions,
  searchQuery,
  onSearchChange,
  filterEstado,
  onEstadoChange,
  filterPlataforma = "all",
  onPlataformaChange,
  plataformas = [],
  onDataChange,
  onCreate,
}: SubscriptionsTableProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelHidden, setPanelHidden] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [editingSubscription, setEditingSubscription] =
    useState<SubscriptionWithDetails | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [renewDialogOpen, setRenewDialogOpen] = useState(false);
  const [renewTargetIds, setRenewTargetIds] = useState<string[]>([]);
  const [renewMonths, setRenewMonths] = useState(1);
  const [optimisticSubscriptions, dispatchOptimistic] = useOptimistic(
    subscriptions,
    (state, action: { type: "delete"; id: string }) =>
      action.type === "delete"
        ? state.filter((s) => s.id !== action.id)
        : state
  );

  const groups = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, SubscriptionWithDetails[]>();
    for (const sub of optimisticSubscriptions) {
      const name = sub.nombre_perfil || "Sin perfil";
      if (!map.has(name)) {
        map.set(name, []);
        order.push(name);
      }
      map.get(name)!.push(sub);
    }

    const result: SubscriptionGroup[] = [];

    for (const name of order) {
      const items = map.get(name)!;
      let minDays = Infinity;
      let minDate = items[0]?.fecha_vencimiento || "";
      let target = items[0];
      for (const sub of items) {
        const days = getDaysUntilExpiry(sub.fecha_vencimiento);
        if (days < minDays) {
          minDays = days;
          minDate = sub.fecha_vencimiento;
          target = sub;
        }
      }
      const plataformas = Array.from(
        new Map(
          items.map((sub) => {
            const value = sub.accounts?.plataforma || "N/A";
            const pf = getPlataformaByValue(sub.accounts?.plataforma || "");
            return [value, pf] as const;
          })
        ).values()
      ).flatMap((pf) => (pf ? [{ label: pf.label, color: pf.color }] : []));

      result.push({
        name,
        items,
        target,
        minDays,
        minDate,
        worstEstado: getCalculatedEstado(minDate),
        plataformas,
      });
    }

    return result.sort((a, b) => a.minDays - b.minDays || a.name.localeCompare(b.name));
  }, [optimisticSubscriptions]);

  const [collapsedProfiles, setCollapsedProfiles] = useState<Set<string>>(new Set());

  const toggleProfile = (name: string) => {
    setCollapsedProfiles((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const expandAll = () => setCollapsedProfiles(new Set());

  const collapseAll = () => {
    setCollapsedProfiles(new Set(groups.map((g) => g.name)));
  };

  const activeId =
    selectedId && optimisticSubscriptions.some((s) => s.id === selectedId)
      ? selectedId
      : (optimisticSubscriptions[0]?.id ?? null);
  const activeSub =
    optimisticSubscriptions.find((s) => s.id === activeId) ?? null;

  const handleCopy = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const [confirmDialog, confirm] = useConfirm();

  const handleDelete = async (id: string) => {
    if (await confirm({ title: "¿Eliminar esta suscripción?", description: "Se eliminará el perfil y no se puede deshacer." })) {
      dispatchOptimistic({ type: "delete", id });
      const result = await deleteSubscription(id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Suscripción eliminada");
      }
      onDataChange?.();
    }
  };

  const handleRenew = (id: string | string[]) => {
    setRenewTargetIds(Array.isArray(id) ? id : [id]);
    setRenewMonths(1);
    setRenewDialogOpen(true);
  };

  const confirmRenew = async () => {
    if (renewTargetIds.length === 0) return;
    const results: Awaited<ReturnType<typeof renewSubscription>>[] = [];
    for (const id of renewTargetIds) {
      results.push(await renewSubscription(id, renewMonths));
    }
    const undoable = renewTargetIds
      .map((id, i) => ({ id, previous: results[i]?.error ? undefined : results[i]?.previous }))
      .filter((x): x is { id: string; previous: RenewalSnapshot } => !!x.previous);
    const undoAction = undoable.length
      ? {
          label: "Deshacer",
          onClick: async () => {
            const undone = await Promise.all(undoable.map((u) => undoRenewal(u.id, u.previous)));
            const failed = undone.filter((r) => r.error).length;
            if (failed) toast.error(`${failed} no se pudieron deshacer`);
            else toast("Renovación deshecha");
            onDataChange?.();
          },
        }
      : undefined;
    const ok = results.filter((r) => r.success && !r.error);
    const errors = results.filter((r) => r.error);
    if (results.length === 1) {
      const r = results[0];
      if (r.error) {
        toast.error(r.error);
      } else {
        toast.success(
          r.newExpiry
            ? `Renovada hasta el ${formatDate(r.newExpiry)}`
            : `Renovada por ${renewMonths} ${renewMonths === 1 ? "mes" : "meses"}`,
          { duration: 6000, action: undoAction }
        );
      }
    } else if (ok.length > 0) {
      const nexts = ok.map((r) => r.newExpiry || "").filter(Boolean);
      const nearest = nexts.length
        ? nexts.reduce((a, b) => (a < b ? a : b))
        : null;
      toast.success(
        nearest
          ? `${ok.length} renovadas · próximo vencimiento: ${formatDate(nearest)}`
          : `${ok.length} suscripciones renovadas`,
        { duration: 6000, action: undoAction }
      );
      if (errors.length > 0) {
        toast.error(`${errors.length} no pudieron renovarse`);
      }
    } else {
      toast.error(errors[0]?.error || "Error al renovar las suscripciones");
    }
    setRenewDialogOpen(false);
    setRenewTargetIds([]);
    onDataChange?.();
  };

  const handleEdit = (subscription: SubscriptionWithDetails) => {
    setEditingSubscription(subscription);
    setFormOpen(true);
  };

  const handleFormClose = () => {
    setEditingSubscription(null);
    setFormOpen(false);
    onDataChange?.();
  };

  const openWhatsApp = (url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const openDetails = (sub: SubscriptionWithDetails, mobile: boolean) => {
    setSelectedId(sub.id);
    if (mobile) {
      setMobileOpen(true);
    } else {
      setPanelHidden(false);
    }
  };

  const detailProps = activeSub
    ? {
        sub: activeSub,
        copiedId,
        onCopy: handleCopy,
        onRenew: handleRenew,
        onEdit: handleEdit,
        onDelete: handleDelete,
        onWhatsApp: openWhatsApp,
        onClose: () => setMobileOpen(false),
      }
    : null;

  // Con búsqueda o filtros activos, la barra se mantiene visible aunque no haya resultados.
  const filtering = searchQuery.trim() !== "" || filterEstado !== "all" || filterPlataforma !== "all";
  if (optimisticSubscriptions.length === 0 && !filtering) {
    return (
      <div className="rounded-xl p-10 text-center bg-card border border-dashed border-border/60">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted/40 border border-border/50">
          <Inbox className="h-5 w-5 text-muted-foreground" />
        </div>
        <p className="mt-3 text-sm font-semibold text-foreground">Sin suscripciones</p>
        <p className="text-sm text-muted-foreground mt-1">
          Agrega la primera suscripción para controlar los perfiles.
        </p>
        {onCreate && (
          <Button onClick={onCreate} className="mt-4 bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="h-4 w-4 mr-1.5" />
            Nueva suscripción
          </Button>
        )}
      </div>
    );
  }

  return (
    <>
      {confirmDialog}
      <div className="flex flex-col lg:flex-row items-start">
        <div className="w-full lg:flex-1 lg:min-w-0 transition-all duration-300 ease-in-out">
          <div className="space-y-4">
            <FilterBar
              searchQuery={searchQuery}
              onSearchChange={onSearchChange}
              filterEstado={filterEstado}
              onEstadoChange={onEstadoChange}
              filterPlataforma={filterPlataforma}
              onPlataformaChange={onPlataformaChange}
              plataformas={plataformas}
              footer={
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    {groups.length} {groups.length === 1 ? "grupo" : "grupos"} · {optimisticSubscriptions.length}{" "}
                    {optimisticSubscriptions.length === 1 ? "suscripción" : "suscripciones"}
                  </p>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={expandAll} className="text-xs h-7">
                      Expandir todo
                    </Button>
                    <Button variant="ghost" size="sm" onClick={collapseAll} className="text-xs h-7">
                      Colapsar todo
                    </Button>
                  </div>
                </div>
              }
            />

            {optimisticSubscriptions.length === 0 && (
              <div className="rounded-2xl bg-card px-6 py-8 text-center shadow-card">
                <p className="text-headline text-foreground">Ninguna suscripción coincide</p>
                <p className="text-sm text-muted-foreground mt-1">Prueba con otro nombre, número o filtro.</p>
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange("");
                    onEstadoChange("all");
                    onPlataformaChange?.("all");
                  }}
                  className="mt-2 text-[15px] font-medium text-primary"
                >
                  Ver todas
                </button>
              </div>
            )}

            {/* Desktop table */}
          <div className="hidden lg:block rounded-xl overflow-hidden bg-card shadow-card">
            <div className="overflow-x-auto">
              <Table className="min-w-[680px]">
                <TableHeader>
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-muted-foreground font-medium py-1 text-xs">Perfil</TableHead>
                    <TableHead className="text-muted-foreground font-medium py-1 text-xs">Cliente</TableHead>
                    <TableHead className="text-muted-foreground font-medium py-1 text-xs">Vence</TableHead>
                    <TableHead className="text-muted-foreground font-medium py-1 text-xs">Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="stagger-children">
                  {groups.map((group) => {
                    const expanded = !collapsedProfiles.has(group.name);
                    const single = group.items.length === 1;
                    return (
                      <Fragment key={group.name}>
                        {!single && (
                          <TableRow
                            onClick={() => toggleProfile(group.name)}
                            className="border-b border-border/50 bg-muted/10 hover:bg-muted/25 cursor-pointer transition-colors"
                          >
                            <TableCell colSpan={4} className="py-1.5 px-3">
                              <div className="flex items-center gap-2">
                                <ChevronRight
                                  className={cn(
                                    "h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-200",
                                    expanded && "rotate-90"
                                  )}
                                />
                                <span className="font-semibold text-sm text-foreground">{group.name}</span>
                                <Badge variant="secondary" className="text-xs px-1.5 shrink-0">
                                  {group.items.length}
                                </Badge>
                                <span className="hidden md:inline text-xs text-muted-foreground truncate min-w-0">
                                  {group.plataformas.map((p) => p.label).join(" · ")}
                                </span>
                                <div className="ml-auto flex items-center gap-2 shrink-0">
                                  <GroupActionButtons group={group} onRenew={handleRenew} onWhatsApp={openWhatsApp} />
                                  <span
                                    className={cn(
                                      "hidden md:inline text-xs font-medium",
                                      group.minDays <= 0
                                        ? "text-red-500 dark:text-red-400"
                                        : group.minDays <= 5
                                          ? "text-amber-500 dark:text-amber-400"
                                          : "text-muted-foreground"
                                    )}
                                  >
                                    Vence {formatDate(group.minDate)} ·{" "}
                                    {group.minDays <= 0 ? "Vencido" : `${group.minDays} días`}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className={`${getStatusColor(group.worstEstado)} text-xs shrink-0`}
                                  >
                                    {group.worstEstado}
                                  </Badge>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                        {(single || expanded) &&
                          group.items.map((sub) => {
                            const plataforma = sub.accounts
                              ? getPlataformaByValue(sub.accounts.plataforma)
                              : null;
                            const days = getDaysUntilExpiry(sub.fecha_vencimiento);
                            const isActive = activeSub?.id === sub.id;

                            return (
                              <TableRow
                                key={sub.id}
                                onClick={() => openDetails(sub, false)}
                                className={cn(
                                  "border-b border-border transition-all duration-200 cursor-pointer",
                                  isActive
                                    ? "bg-emerald-500/5 hover:bg-emerald-500/10"
                                    : "hover:bg-accent/30"
                                )}
                              >
                                <TableCell className="py-1">
                                  <div className="flex items-center gap-1.5">
                                    <Badge
                                      variant="secondary"
                                      className={`${getPlatformColorClasses(plataforma?.color ?? "slate").badge} font-medium text-xs shrink-0`}
                                    >
                                      {plataforma?.label || sub.accounts?.plataforma || "N/A"}
                                    </Badge>
                                    <span className="text-xs text-muted-foreground truncate">
                                      {sub.nombre_perfil}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="py-1">
                                  <span className="text-foreground text-xs">{getClientName(sub)}</span>
                                </TableCell>
                                <TableCell className="py-1">
                                  <span
                                    className={cn(
                                      "text-xs font-medium",
                                      days <= 0
                                        ? "text-red-500 dark:text-red-400"
                                        : days <= 5
                                          ? "text-amber-500 dark:text-amber-400"
                                          : "text-foreground"
                                    )}
                                  >
                                    {formatDate(sub.fecha_vencimiento)}
                                  </span>
                                  <span
                                    className={cn(
                                      "text-xs ml-1",
                                      days <= 0
                                        ? "text-red-500/80 dark:text-red-400/80"
                                        : days <= 5
                                          ? "text-amber-500/80 dark:text-amber-400/80"
                                          : "text-muted-foreground"
                                    )}
                                  >
                                    · {days <= 0 ? "Vencido" : `${days} días`}
                                  </span>
                                </TableCell>
                                <TableCell className="py-1">
                                  <Badge
                                    variant="outline"
                                    className={`${getStatusColor(sub.estadoCalculado || getCalculatedEstado(sub.fecha_vencimiento))} text-xs`}
                                  >
                                    {sub.estadoCalculado || getCalculatedEstado(sub.fecha_vencimiento)}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="lg:hidden space-y-2">
            {groups.map((group) => {
              const expanded = !collapsedProfiles.has(group.name);
              const single = group.items.length === 1;
              return (
                <Fragment key={group.name}>
                  {!single && (
                    <div className="flex items-center gap-2 rounded-xl border border-border/50 bg-card px-3 py-2">
                      <button
                        type="button"
                        onClick={() => toggleProfile(group.name)}
                        className="flex items-center gap-1.5 min-w-0 flex-1"
                      >
                        <ChevronRight
                          className={cn(
                            "h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-200",
                            expanded && "rotate-90"
                          )}
                        />
                        <span className="font-semibold text-foreground text-xs truncate">{group.name}</span>
                        <Badge variant="secondary" className="text-xs px-1.5 shrink-0">
                          {group.items.length}
                        </Badge>
                      </button>
                      <GroupActionButtons group={group} onRenew={handleRenew} onWhatsApp={openWhatsApp} />
                    </div>
                  )}
                  {(single || expanded) &&
                    group.items.map((sub) => {
                      const plataforma = sub.accounts
                        ? getPlataformaByValue(sub.accounts.plataforma)
                        : null;
                      const colorKey = plataforma?.color ?? "slate";
                      const days = getDaysUntilExpiry(sub.fecha_vencimiento);

                      return (
                        <div
                          key={sub.id}
                          onClick={() => openDetails(sub, true)}
                          className="rounded-xl p-3 bg-card shadow-card active:scale-[0.99] transition-all duration-150 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant="secondary"
                              className={`${getPlatformColorClasses(colorKey).badge} font-medium text-xs shrink-0`}
                            >
                              {plataforma?.label || sub.accounts?.plataforma || "N/A"}
                            </Badge>
                            <span className="font-medium text-foreground text-xs truncate">
                              {sub.nombre_perfil}
                            </span>
                            <ChevronRight className="ml-auto h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-1.5">
                            <span className="text-xs text-muted-foreground truncate">
                              {getClientName(sub)}
                            </span>
                            <span className="text-xs font-semibold text-foreground shrink-0">
                              {sub.precio_cobrado ? `${MONEDA} ${sub.precio_cobrado.toFixed(2)}` : "-"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-1">
                            <span
                              className={cn(
                                "text-xs font-medium",
                                days <= 0
                                  ? "text-red-500 dark:text-red-400"
                                  : days <= 5
                                    ? "text-amber-500 dark:text-amber-400"
                                    : "text-foreground"
                              )}
                            >
                              {formatDate(sub.fecha_vencimiento)}
                              <span className="text-xs text-muted-foreground ml-1">
                                {days <= 0 ? "· Vencido" : `· ${days} días`}
                              </span>
                            </span>
                            <Badge
                              variant="outline"
                              className={`${getStatusColor(sub.estadoCalculado || getCalculatedEstado(sub.fecha_vencimiento))} text-xs shrink-0`}
                            >
                              {sub.estadoCalculado || getCalculatedEstado(sub.fecha_vencimiento)}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                </Fragment>
              );
            })}
          </div>
        </div>
        </div>

        {/* Desktop slide-in drawer (right to left, content adjusts, follows scroll) */}
        <aside
          className={cn(
            "hidden lg:block lg:self-stretch shrink-0 overflow-x-clip transition-all duration-300 ease-in-out border-l border-border/50",
            panelHidden ? "lg:w-0 border-l-0" : "lg:w-[340px] lg:ml-6"
          )}
        >
          <div className="w-[340px] lg:h-full">
            {activeSub && !panelHidden && detailProps && (
              <div className="rounded-2xl border border-border/50 bg-card p-5 lg:sticky lg:top-16 max-h-[calc(100vh-5rem)] overflow-y-auto">
                <DetailsPanel {...detailProps} onClose={() => setPanelHidden(true)} />
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile bottom sheet */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="bottom" showCloseButton={false} className="max-h-[85vh] overflow-y-auto p-4 pb-6 sm:p-5">
          <SheetTitle className="sr-only">Detalles de la suscripción</SheetTitle>
          {activeSub && detailProps && (
            <DetailsPanel {...detailProps} onClose={() => setMobileOpen(false)} />
          )}
        </SheetContent>
      </Sheet>

      <SubscriptionForm
        open={formOpen}
        onOpenChange={handleFormClose}
        subscription={editingSubscription}
      />

      {/* Renewal period dialog */}
      <Dialog open={renewDialogOpen} onOpenChange={setRenewDialogOpen}>
        <DialogContent className="max-w-sm bg-popover border border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground text-lg font-semibold">
              {renewTargetIds.length > 1 ? `Renovar ${renewTargetIds.length} suscripciones` : "Renovar Suscripción"}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Selecciona el período de renovación
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2">
            {[
              { months: 1, label: "1 mes" },
              { months: 3, label: "3 meses" },
              { months: 6, label: "6 meses" },
              { months: 12, label: "12 meses" },
            ].map((opt) => (
              <button
                key={opt.months}
                type="button"
                onClick={() => setRenewMonths(opt.months)}
                className={`rounded-xl p-3 text-center transition-all duration-200 border ${
                  renewMonths === opt.months
                    ? "bg-emerald-500/10 border-emerald-500/30 text-foreground shadow-lg shadow-emerald-500/5"
                    : "bg-background border-border text-muted-foreground hover:bg-accent"
                }`}
              >
                <p className="font-medium text-sm">{opt.label}</p>
              </button>
            ))}
          </div>
          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setRenewDialogOpen(false)} className="rounded-xl">
              Cancelar
            </Button>
            <Button onClick={confirmRenew} className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90">
              <RotateCw className="h-3.5 w-3.5 mr-1.5" />
              Renovar {renewMonths} {renewMonths === 1 ? "mes" : "meses"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
