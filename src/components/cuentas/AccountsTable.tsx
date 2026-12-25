"use client";

import { useState, useOptimistic } from "react";
import Link from "next/link";
import Image from "next/image";
import { Trash2, Edit, RotateCw, Copy, Check, ExternalLink, Mail, KeyRound, X, ShieldAlert } from "lucide-react";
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
import { useQuickView } from "@/components/sheets/QuickView";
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
import { getPlataformaByValue, getPlataformaLogo, getPlatformColorClasses, MONEDA, isIptv, getPlataformaUrl } from "@/lib/constants";
import { AccountForm } from "./AccountForm";
import { AccountsFilterBar } from "./AccountsFilterBar";
import { SubscriptionForm } from "../suscripciones/SubscriptionForm";
import { deleteAccount, setCuentaVencida } from "@/lib/actions/accounts";
import {
  deleteSubscription,
  renewSubscription,
} from "@/lib/actions/subscriptions";
import type { Account, Subscription, SubscriptionWithDetails } from "@/types";
import { useConfirm } from "@/components/shared/useConfirm";

interface AccountsTableProps {
  accounts: Account[];
  subscriptions: Subscription[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filterPlataforma: string;
  onPlataformaChange: (v: string) => void;
  onDataChange?: () => void;
  availablePlatforms?: { value: string; count: number }[];
}

function getProfileStatus(sub: Subscription): "active" | "expiring" | "expired" | "suspended" {
  if (sub.estado === "Suspendido") return "suspended";
  if (sub.estado === "Vencido") return "expired";
  if (sub.estado === "Por Vencer") return "expiring";
  if (sub.estado === "Activo") {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = getDaysUntilExpiry(sub.fecha_vencimiento);
    if (diffDays <= 0) return "expired";
    if (diffDays <= 7) return "expiring";
    return "active";
  }
  return "active";
}

function getStatusColor(status: string): string {
  switch (status) {
    case "active": return "bg-emerald-500 dark:bg-emerald-400";
    case "expiring": return "bg-amber-500 dark:bg-amber-400";
    case "expired": return "bg-red-500 dark:bg-red-400";
    case "suspended": return "bg-muted-foreground/50";
    default: return "bg-muted-foreground/30";
  }
}

function getStatusTooltip(sub: Subscription, status: string): string {
  const base = status === "active" ? "Activo" : status === "expiring" ? "Por vencer" : status === "expired" ? "Vencido" : "Suspendido";
  return `${sub.nombre_perfil} — ${base}`;
}

function getProfileLabel(status: string): string {
  return status === "active" ? "Activo" : status === "expiring" ? "Por vencer" : status === "expired" ? "Vencido" : "Suspendido";
}

const PROFILE_BADGE: Record<string, string> = {
  active: "bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/20",
  expiring: "bg-amber-500/10 text-amber-500 dark:text-amber-400 border-amber-500/20",
  expired: "bg-red-500/10 text-red-500 dark:text-red-400 border-red-500/20",
  suspended: "bg-muted text-muted-foreground border-border",
};

function getDaysUntilExpiry(fechaVencimiento: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = parseDateOnly(fechaVencimiento);
  return Math.round((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatDate(value: string, options?: Intl.DateTimeFormatOptions): string {
  return formatDateOnly(value, "es-PE", options);
}

/* ---------- Detalles (panel desktop y sheet mobile) ---------- */

interface AccountDetailsPanelProps {
  account: Account;
  subscriptions: Subscription[];
  copiedId: string | null;
  onCopy: (text: string, id: string) => void;
  onEdit: (account: Account) => void;
  onDelete: (id: string) => void;
  onRenewSubscription: (sub: Subscription) => void;
  onEditSubscription: (sub: Subscription) => void;
  onOpenProfile: (sub: Subscription) => void;
  onDeleteSubscription: (sub: Subscription) => void;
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
      <p className="text-xs text-muted-foreground truncate">{label}</p>
      <p className={cn("text-xs font-semibold truncate", highlight ? "text-amber-500 dark:text-amber-400" : "text-foreground")}>
        {value}
      </p>
    </div>
  );
}

function AccountDetailsPanel({
  account,
  subscriptions,
  copiedId,
  onCopy,
  onEdit,
  onDelete,
  onRenewSubscription,
  onEditSubscription,
  onDeleteSubscription,
  onOpenProfile,
  onClose,
}: AccountDetailsPanelProps) {
  const plataforma = getPlataformaByValue(account.plataforma);
  const colorKey = plataforma?.color ?? "slate";
  const isIptvAccount = isIptv(account.plataforma);
  const logo = getPlataformaLogo(account.plataforma);
  const correo = isIptvAccount ? account.usuario_xtream || "" : account.correo || "";
  const contrasena = account.contraseña || "";
  const plataformaUrl = getPlataformaUrl(account.plataforma);
  const initials = (plataforma?.label ?? "N/A").split(" ")[0].slice(0, 3).toUpperCase();
  const daysToExpiry = account.fecha_vencimiento_proveedor
    ? getDaysUntilExpiry(account.fecha_vencimiento_proveedor)
    : null;
  const accountSubs = subscriptions
    .filter((s) => s.cuenta_id === account.id)
    .sort((a, b) => new Date(a.fecha_vencimiento).getTime() - new Date(b.fecha_vencimiento).getTime());

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">Detalles de la cuenta</h3>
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
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{plataforma?.label ?? account.plataforma}</p>
          <p className="truncate text-xs text-muted-foreground">
            {isIptvAccount ? (account.servidor_xtream || "Servidor IPTV") : (account.proveedor || "Cuenta streaming")}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <FieldRow
          label={isIptvAccount ? "Usuario Xtream" : "Correo"}
          value={correo || "-"}
          onCopy={correo ? () => onCopy(correo, `a-correo-${account.id}`) : undefined}
          copied={copiedId === `a-correo-${account.id}`}
        />
        <FieldRow
          label="Contraseña"
          value={contrasena ? "********" : "-"}
          onCopy={contrasena ? () => onCopy(contrasena, `a-pass-${account.id}`) : undefined}
          copied={copiedId === `a-pass-${account.id}`}
        />
        {isIptvAccount && account.url_server && (
          <FieldRow
            label="URL Servidor"
            value={account.url_server}
            onCopy={() => onCopy(account.url_server!, `a-url-${account.id}`)}
            copied={copiedId === `a-url-${account.id}`}
          />
        )}
        {isIptvAccount && account.url_panel_iptv && (
          <FieldRow
            label="URL Panel"
            value={account.url_panel_iptv}
            onCopy={() => onCopy(account.url_panel_iptv!, `a-panel-${account.id}`)}
            copied={copiedId === `a-panel-${account.id}`}
          />
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <MiniStat label="Costo" value={account.precio_costo ? `${MONEDA} ${account.precio_costo.toFixed(2)}` : "-"} />
        <MiniStat
          label={isIptvAccount ? "Servidor" : "Proveedor"}
          value={isIptvAccount ? (account.servidor_xtream || "-") : (account.proveedor || "-")}
        />
        <MiniStat
          label="Vence proveedor"
          value={account.fecha_vencimiento_proveedor ? formatDate(account.fecha_vencimiento_proveedor) : "-"}
          highlight={daysToExpiry !== null && daysToExpiry <= 5}
        />
      </div>

      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
          Perfiles asignados ({accountSubs.length}/{account.total_perfiles})
        </p>
        {accountSubs.length === 0 ? (
          <p className="text-xs text-muted-foreground">Sin perfiles asignados.</p>
        ) : (
          <div className="space-y-1.5">
            {accountSubs.map((sub) => {
              const status = getProfileStatus(sub);
              return (
                <div key={sub.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-background/50 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(sub)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-[14px] font-medium text-foreground">
                      {sub.nombre_perfil}
                      {(sub as SubscriptionWithDetails).clients?.nombre_completo ? (
                        <span className="font-normal text-muted-foreground">
                          {" · "}
                          {(sub as SubscriptionWithDetails).clients?.nombre_completo}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[12px] text-muted-foreground">Vence {formatDate(sub.fecha_vencimiento)}</p>
                  </button>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Badge variant="outline" className={`${PROFILE_BADGE[status]} text-xs shrink-0`}>
                      {getProfileLabel(status)}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-muted-foreground hover:text-foreground"
                      title="Renovar"
                      onClick={() => onRenewSubscription(sub)}
                    >
                      <RotateCw className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-muted-foreground hover:text-foreground"
                      title="Editar"
                      onClick={() => onEditSubscription(sub)}
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-red-500 hover:text-red-500 hover:bg-red-500/10"
                      title="Eliminar"
                      onClick={() => onDeleteSubscription(sub)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 pt-1">
        <Link href={`/suscripciones?plataforma=${account.plataforma}`} className="flex-1">
          <Button variant="outline" className="w-full h-9">
            Ver suscripciones
          </Button>
        </Link>
        {plataformaUrl && (
          <Button
            variant="outline"
            size="icon"
            className="h-9 w-9"
            title="Abrir plataforma"
            onClick={() => window.open(plataformaUrl, "_blank", "noopener,noreferrer")}
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        )}
        <Button variant="outline" className="flex-1 h-9" onClick={() => onEdit(account)}>
          <Edit className="h-3.5 w-3.5 mr-1.5" />
          Editar
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-red-500 hover:text-red-500 hover:bg-red-500/10"
          onClick={() => onDelete(account.id)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

/* ---------- Tabla principal ---------- */

export function AccountsTable({
  accounts,
  subscriptions,
  searchQuery,
  onSearchChange,
  filterPlataforma,
  onPlataformaChange,
  onDataChange,
  availablePlatforms = [],
}: AccountsTableProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { openProfile } = useQuickView();
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [renewDialogOpen, setRenewDialogOpen] = useState(false);
  const [renewTarget, setRenewTarget] = useState<Subscription | null>(null);
  const [renewMonths, setRenewMonths] = useState(1);
  const [editingSubscription, setEditingSubscription] = useState<SubscriptionWithDetails | null>(null);
  const [subFormOpen, setSubFormOpen] = useState(false);
  const [optimisticAccounts, dispatchOptimistic] = useOptimistic(
    accounts,
    (state, action: { type: "delete"; id: string }) =>
      action.type === "delete"
        ? state.filter((a) => a.id !== action.id)
        : state
  );

  const activeAccount = optimisticAccounts.find((a) => a.id === selectedId) ?? null;

  const handleCopy = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const [confirmDialog, confirm] = useConfirm();

  const handleDelete = async (id: string) => {
    if (await confirm({ title: "¿Eliminar esta cuenta?", description: "Se eliminará la cuenta y no se puede deshacer." })) {
      dispatchOptimistic({ type: "delete", id });
      const result = await deleteAccount(id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Cuenta eliminada");
      }
      onDataChange?.();
    }
  };

  const handleEdit = (account: Account) => {
    setEditingAccount(account);
    setFormOpen(true);
  };

  const handleFormClose = () => {
    setEditingAccount(null);
    setFormOpen(false);
    onDataChange?.();
  };

  const handleSubRenew = (sub: Subscription) => {
    setRenewTarget(sub);
    setRenewMonths(1);
    setRenewDialogOpen(true);
  };

  const confirmSubRenew = async () => {
    if (!renewTarget) return;
    const result = await renewSubscription(renewTarget.id, renewMonths);
    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success(`Suscripción renovada por ${renewMonths} ${renewMonths === 1 ? "mes" : "meses"}`);
    }
    setRenewDialogOpen(false);
    setRenewTarget(null);
    onDataChange?.();
  };

  const handleSubEdit = (sub: Subscription) => {
    const withDetails: SubscriptionWithDetails = {
      ...sub,
      accounts: optimisticAccounts.find((a) => a.id === sub.cuenta_id) ?? undefined,
    };
    setEditingSubscription(withDetails);
    setSubFormOpen(true);
  };

  const handleSubFormClose = () => {
    setEditingSubscription(null);
    setSubFormOpen(false);
    onDataChange?.();
  };

  const handleSubDelete = async (sub: Subscription) => {
    if (await confirm({ title: `¿Eliminar el perfil "${sub.nombre_perfil}"?`, description: "Se eliminará este perfil y no se puede deshacer." })) {
      const result = await deleteSubscription(sub.id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Suscripción eliminada");
      }
      onDataChange?.();
    }
  };

  const getCorreo = (account: Account) => {
    if (isIptv(account.plataforma)) return account.usuario_xtream || "";
    return account.correo || "";
  };

  const truncarCorreo = (correo: string) => {
    if (!correo) return "";
    return correo.length > 5 ? correo.slice(0, 5) + "..." : correo;
  };

  const mascararContrasena = (pass: string) => {
    if (!pass) return "";
    return "********";
  };

  const getVencimientoColor = (fecha: string | null) => {
    if (!fecha) return "text-muted-foreground";
    const diffDays = getDaysUntilExpiry(fecha);
    if (diffDays <= 0) return "text-red-500 dark:text-red-400";
    if (diffDays <= 5) return "text-amber-500 dark:text-amber-400";
    return "text-emerald-500 dark:text-emerald-400";
  };

  // Vencida si el operador la marcó o si el vencimiento del proveedor ya pasó.
  const isCuentaVencida = (a: Account) =>
    a.cuenta_vencida ||
    (!!a.fecha_vencimiento_proveedor && getDaysUntilExpiry(a.fecha_vencimiento_proveedor) <= 0);

  const handleToggleVencida = async (account: Account) => {
    const next = !account.cuenta_vencida;
    const result = await setCuentaVencida(account.id, next);
    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success(next ? "Cuenta marcada como vencida" : "Marca de vencida quitada");
    }
    onDataChange?.();
  };

  const getAccountProfiles =(accountId: string, totalPerfiles: number) => {
    const accountSubs = subscriptions
      .filter((s) => s.cuenta_id === accountId)
      .sort((a, b) => new Date(a.fecha_vencimiento).getTime() - new Date(b.fecha_vencimiento).getTime());

    const profiles: Array<{ status: string; tooltip: string }> = [];
    for (let i = 0; i < totalPerfiles; i++) {
      if (i < accountSubs.length) {
        const sub = accountSubs[i];
        const status = getProfileStatus(sub);
        profiles.push({ status, tooltip: `${sub.nombre_perfil} — ${getStatusTooltip(sub, status)}` });
      } else {
        profiles.push({ status: "free", tooltip: "Libre" });
      }
    }
    return profiles;
  };

  const openDetails = (account: Account, mobile: boolean) => {
    void mobile;
    setSelectedId(account.id);
    setMobileOpen(true);
  };

  const detailProps = activeAccount
    ? {
        account: activeAccount,
        subscriptions,
        copiedId,
        onCopy: handleCopy,
        onEdit: handleEdit,
        onDelete: handleDelete,
        onRenewSubscription: handleSubRenew,
        onEditSubscription: handleSubEdit,
        onOpenProfile: (sub: Subscription) => {
          setMobileOpen(false);
          openProfile(sub.id, { ...(sub as SubscriptionWithDetails), accounts: activeAccount });
        },
        onDeleteSubscription: handleSubDelete,
        onClose: () => setMobileOpen(false),
      }
    : null;

  const filtering = filterPlataforma !== "all" || searchQuery.trim() !== "";
  if (optimisticAccounts.length === 0 && !filtering) {
    return (
      <div className="rounded-xl p-10 text-center bg-card shadow-card">
        <p className="text-muted-foreground">No hay cuentas registradas.</p>
        <p className="text-sm text-muted-foreground mt-1">
          Crea una nueva cuenta para comenzar.
        </p>
      </div>
    );
  }

  return (
    <>
      {confirmDialog}
      <div className="flex flex-col lg:flex-row items-start">
        <div className="w-full lg:flex-1 lg:min-w-0 transition-all duration-300 ease-in-out">
          <div className="space-y-4">
            <AccountsFilterBar
              searchQuery={searchQuery}
              onSearchChange={onSearchChange}
              filterPlataforma={filterPlataforma}
              onPlataformaChange={onPlataformaChange}
              available={availablePlatforms}
            />

            {optimisticAccounts.length === 0 && (
              <div className="rounded-2xl bg-card px-6 py-8 text-center shadow-card">
                <p className="text-headline text-foreground">Ninguna cuenta coincide</p>
                <button
                  type="button"
                  onClick={() => {
                    onPlataformaChange("all");
                    onSearchChange("");
                  }}
                  className="mt-2 text-[15px] font-medium text-primary"
                >
                  Ver todas
                </button>
              </div>
            )}

            {/* Desktop Table */}
            <div className="hidden md:block rounded-xl overflow-hidden bg-card shadow-card">
              <div className="overflow-x-auto">
                <Table className="min-w-[760px]">
                  <TableHeader>
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-muted-foreground font-medium py-1 text-xs">Plataforma</TableHead>
                      <TableHead className="text-muted-foreground font-medium py-1 text-xs">Correo</TableHead>
                      <TableHead className="text-muted-foreground font-medium py-1 text-xs">Contraseña</TableHead>
                      <TableHead className="text-muted-foreground font-medium py-1 text-xs">Perfiles</TableHead>
                      <TableHead className="text-muted-foreground font-medium py-1 text-xs">Costo</TableHead>
                      <TableHead className="text-muted-foreground font-medium py-1 text-xs">Vence</TableHead>
                      <TableHead className="text-muted-foreground font-medium text-right py-1 text-xs">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="stagger-children">
                    {optimisticAccounts.map((account) => {
                      const plataforma = getPlataformaByValue(account.plataforma);
                      const correo = getCorreo(account);
                      const contrasena = account.contraseña || "";
                      const plataformaUrl = getPlataformaUrl(account.plataforma);
                      const copyCorreoId = `copy-correo-${account.id}`;
                      const copyPassId = `copy-pass-${account.id}`;
                      const profiles = getAccountProfiles(account.id, account.total_perfiles);

                      return (
                        <TableRow
                          key={account.id}
                          onClick={() => openDetails(account, false)}
                          className={cn(
                            "border-b border-border transition-all duration-200 cursor-pointer",
                            selectedId === account.id
                              ? "bg-emerald-500/5 hover:bg-emerald-500/10"
                              : "hover:bg-accent/30"
                          )}
                        >
                          <TableCell className="py-1">
                            <Link
                              href={`/suscripciones?plataforma=${account.plataforma}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Badge variant="secondary" className={`${getPlatformColorClasses(plataforma?.color ?? "slate").badge} font-medium text-xs hover:opacity-80 transition-opacity cursor-pointer`}>
                                {plataforma?.label || account.plataforma}
                              </Badge>
                            </Link>
                          </TableCell>
                          <TableCell className="py-1">
                            <div className="flex items-center gap-1.5">
                              {correo ? (
                                <Link
                                  href={`/suscripciones?buscar=${encodeURIComponent(correo)}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-muted-foreground text-xs font-mono hover:text-foreground transition-colors truncate max-w-[120px]"
                                  title={correo}
                                >
                                  {truncarCorreo(correo)}
                                </Link>
                              ) : (
                                <span className="text-muted-foreground text-xs font-mono">-</span>
                              )}
                              {correo && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-5 w-5 text-muted-foreground hover:text-foreground"
                                  onClick={(e) => { e.stopPropagation(); handleCopy(correo, copyCorreoId); }}
                                >
                                  {copiedId === copyCorreoId ? <Check className="h-3 w-3 text-emerald-500 dark:text-emerald-400" /> : <Copy className="h-3 w-3" />}
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="py-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-muted-foreground text-xs font-mono">
                                {contrasena ? mascararContrasena(contrasena) : "-"}
                              </span>
                              {contrasena && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-5 w-5 text-muted-foreground hover:text-foreground"
                                  onClick={(e) => { e.stopPropagation(); handleCopy(contrasena, copyPassId); }}
                                >
                                  {copiedId === copyPassId ? <Check className="h-3 w-3 text-emerald-500 dark:text-emerald-400" /> : <Copy className="h-3 w-3" />}
                                </Button>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="py-1">
                            <div className="flex items-center gap-1">
                              {profiles.map((profile, i) => (
                                <div key={i} title={profile.tooltip} className={`h-3 w-3 rounded-full hover:scale-150 cursor-default transition-all ${profile.status === "free" ? "bg-muted border border-border" : getStatusColor(profile.status)}`} />
                              ))}
                              <span className="text-muted-foreground text-xs ml-0.5">{profiles.filter((p) => p.status !== "free").length}/{account.total_perfiles}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-foreground text-sm py-1">
                            {account.precio_costo ? `${MONEDA} ${account.precio_costo.toFixed(2)}` : "-"}
                          </TableCell>
                          <TableCell className="py-1">
                            <div className="flex items-center gap-1.5">
                              <span className={`font-medium text-sm ${getVencimientoColor(account.fecha_vencimiento_proveedor)}`}>
                                {account.fecha_vencimiento_proveedor ? formatDate(account.fecha_vencimiento_proveedor) : "-"}
                              </span>
                              {isCuentaVencida(account) && (
                                <Badge variant="outline" className="border-red-500/40 text-red-500 dark:text-red-400 text-xs font-semibold">
                                  Vencida
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right py-1">
                            <div className="flex items-center justify-end gap-0.5">
                              {plataformaUrl && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-9 w-9 text-muted-foreground hover:text-blue-500 dark:hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-all duration-200"
                                  title="Abrir plataforma"
                                  onClick={(e) => { e.stopPropagation(); window.open(plataformaUrl, "_blank", "noopener,noreferrer"); }}
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className={cn(
                                  "h-9 w-9 rounded-lg transition-all duration-200",
                                  account.cuenta_vencida
                                    ? "text-red-500 dark:text-red-400 hover:bg-red-500/10"
                                    : "text-muted-foreground hover:text-red-500 dark:hover:text-red-400 hover:bg-red-500/10"
                                )}
                                title={account.cuenta_vencida ? "Quitar marca de vencida" : "Marcar como vencida"}
                                onClick={(e) => { e.stopPropagation(); handleToggleVencida(account); }}
                              >
                                <ShieldAlert className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-all duration-200"
                                onClick={(e) => { e.stopPropagation(); handleEdit(account); }}
                              >
                                <Edit className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-9 w-9 text-muted-foreground hover:text-red-500 dark:hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all duration-200"
                                onClick={(e) => { e.stopPropagation(); handleDelete(account.id); }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Tarjetas en el celular: plataforma, ocupación, pago al proveedor y copiar datos */}
            <ul className="md:hidden space-y-2.5 stagger-children">
              {optimisticAccounts.map((account) => {
                const plataforma = getPlataformaByValue(account.plataforma);
                const logo = getPlataformaLogo(account.plataforma);
                const correo = getCorreo(account);
                const contrasena = account.contraseña || "";
                const copyCorreoId = `copy-correo-m-${account.id}`;
                const copyPassId = `copy-pass-m-${account.id}`;
                const profiles = getAccountProfiles(account.id, account.total_perfiles);
                const usados = profiles.filter((p) => p.status !== "free").length;
                const libres = account.total_perfiles - usados;
                const dias = account.fecha_vencimiento_proveedor
                  ? getDaysUntilExpiry(account.fecha_vencimiento_proveedor)
                  : null;
                const pago =
                  dias == null
                    ? null
                    : dias < 0
                      ? { text: `Pago al proveedor vencido hace ${-dias} d`, tone: "text-red-600 dark:text-red-400" }
                      : dias === 0
                        ? { text: "Pagar al proveedor hoy", tone: "text-red-600 dark:text-red-400" }
                        : dias <= 5
                          ? { text: `Pagar al proveedor en ${dias} d`, tone: "text-amber-600 dark:text-amber-400" }
                          : {
                              text: `Proveedor: ${formatDate(account.fecha_vencimiento_proveedor!, { day: "numeric", month: "short" })}`,
                              tone: "text-muted-foreground",
                            };

                return (
                  <li key={account.id} className="rounded-2xl bg-card shadow-card">
                    <button
                      type="button"
                      onClick={() => openDetails(account, true)}
                      className="pressable flex w-full items-center gap-3 px-4 pt-3.5 pb-2 text-left"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary">
                        {logo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={logo} alt="" className="h-6 w-6 object-contain" />
                        ) : (
                          <span className="text-sm font-bold text-muted-foreground">
                            {(plataforma?.label ?? account.plataforma).charAt(0)}
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-foreground">
                          {plataforma?.label || account.plataforma}
                        </span>
                        <span className="block truncate text-footnote text-muted-foreground">
                          {correo || "Sin correo"}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[15px] font-semibold tabular-nums text-foreground">
                          {usados}/{account.total_perfiles}
                        </span>
                        <span
                          className={`block text-[12px] ${libres > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}
                        >
                          {libres > 0 ? `${libres} libre${libres === 1 ? "" : "s"}` : "Llena"}
                        </span>
                      </span>
                    </button>

                    {/* Ocupación: un segmento por perfil */}
                    <div className="flex gap-1 px-4" aria-hidden>
                      {profiles.map((profile, i) => (
                        <span
                          key={i}
                          className={`h-1.5 flex-1 rounded-full ${
                            profile.status === "free"
                              ? "bg-secondary"
                              : profile.status === "expired"
                                ? "bg-red-500"
                                : profile.status === "expiring"
                                  ? "bg-amber-500"
                                  : profile.status === "suspended"
                                    ? "bg-muted-foreground/40"
                                    : "bg-emerald-500"
                          }`}
                        />
                      ))}
                    </div>

                    {pago && <p className={`px-4 pt-2 text-footnote font-medium ${pago.tone}`}>{pago.text}</p>}

                    {(correo || contrasena) && (
                      <div className="grid grid-cols-2 gap-2 px-4 pt-3 pb-3.5">
                        <button
                          type="button"
                          disabled={!correo}
                          onClick={() => correo && handleCopy(correo, copyCorreoId)}
                          className="pressable flex h-10 items-center justify-center gap-1.5 rounded-xl bg-secondary text-[13px] font-semibold text-foreground disabled:opacity-40"
                        >
                          {copiedId === copyCorreoId ? (
                            <Check className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <Mail className="h-4 w-4 text-muted-foreground" />
                          )}
                          {copiedId === copyCorreoId ? "Copiado" : "Copiar correo"}
                        </button>
                        <button
                          type="button"
                          disabled={!contrasena}
                          onClick={() => contrasena && handleCopy(contrasena, copyPassId)}
                          className="pressable flex h-10 items-center justify-center gap-1.5 rounded-xl bg-secondary text-[13px] font-semibold text-foreground disabled:opacity-40"
                        >
                          {copiedId === copyPassId ? (
                            <Check className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <KeyRound className="h-4 w-4 text-muted-foreground" />
                          )}
                          {copiedId === copyPassId ? "Copiada" : "Copiar clave"}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

      </div>

      {/* Tarjeta de la cuenta, encima de la página (hoja en el celular, tarjeta en escritorio) */}
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent
          showCloseButton={false}
          className="max-h-[90dvh] overflow-y-auto overscroll-contain p-4 sm:max-w-md sm:p-5"
        >
          <DialogTitle className="sr-only">Detalles de la cuenta</DialogTitle>
          {activeAccount && detailProps && (
            <AccountDetailsPanel {...detailProps} onClose={() => setMobileOpen(false)} />
          )}
        </DialogContent>
      </Dialog>

      <AccountForm open={formOpen} onOpenChange={handleFormClose} account={editingAccount} />

      <SubscriptionForm
        open={subFormOpen}
        onOpenChange={handleSubFormClose}
        subscription={editingSubscription}
      />

      <Dialog open={renewDialogOpen} onOpenChange={setRenewDialogOpen}>
        <DialogContent className="max-w-sm bg-popover border border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground text-lg font-semibold">
              Renovar {renewTarget ? renewTarget.nombre_perfil : "Suscripción"}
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
            <Button onClick={confirmSubRenew} className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90">
              <RotateCw className="h-3.5 w-3.5 mr-1.5" />
              Renovar {renewMonths} {renewMonths === 1 ? "mes" : "meses"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
