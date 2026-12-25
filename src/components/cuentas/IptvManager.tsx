"use client";

import { useState } from "react";
import { Plus, Trash2, Radio, Edit, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createAccount, updateAccount, deleteAccount } from "@/lib/actions/accounts";
import type { Account } from "@/types";
import { useConfirm } from "@/components/shared/useConfirm";

interface IptvManagerProps {
  accounts: Account[];
  onUpdate: () => void;
}

export function IptvManager({ accounts, onUpdate }: IptvManagerProps) {
  const [open, setOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [url, setUrl] = useState("");
  const [nombre, setNombre] = useState("");
  const [urlPanel, setUrlPanel] = useState("");
  const [loading, setLoading] = useState(false);

  const iptvAccounts = accounts.filter((a) => a.plataforma === "iptv");

  const handleOpen = (account?: Account) => {
    if (account) {
      setEditingAccount(account);
      setNombre(account.servidor_xtream || "");
      setUrl(account.url_server || "");
      setUrlPanel(account.url_panel_iptv || "");
    } else {
      setEditingAccount(null);
      setNombre("");
      setUrl("");
      setUrlPanel("");
    }
    setOpen(true);
  };

  const handleClose = () => {
    setEditingAccount(null);
    setNombre("");
    setUrl("");
    setUrlPanel("");
    setOpen(false);
  };

  const handleSave = async () => {
    if (!url) return;
    if (editingAccount) {
      const ok = await confirm({ title: "¿Guardar los cambios?", description: "Se actualizará este servidor IPTV.", confirmLabel: "Guardar", tone: "default" });
      if (!ok) return;
    }
    setLoading(true);

    const fd = new FormData();
    fd.set("plataforma", "iptv");
    fd.set("correo", "");
    fd.set("contraseña", "");
    fd.set("total_perfiles", "3");
    fd.set("proveedor", "");
    fd.set("precio_costo", "");
    fd.set("fecha_vencimiento_proveedor", "");
    fd.set("servidor_xtream", nombre);
    fd.set("url_server", url);
    fd.set("url_panel_iptv", urlPanel);
    fd.set("usuario_xtream", "");

    if (editingAccount) {
      await updateAccount(editingAccount.id, null, fd);
    } else {
      await createAccount(null, fd);
    }

    handleClose();
    setLoading(false);
    onUpdate();
  };

  const [confirmDialog, confirm] = useConfirm();

  const handleDelete = async (id: string) => {
    if (await confirm({ title: "¿Eliminar este servidor IPTV?", description: "Se eliminará el servidor y no se puede deshacer." })) {
      await deleteAccount(id);
      onUpdate();
    }
  };

  return (
    <div className="rounded-2xl p-6 bg-card shadow-card">
      {confirmDialog}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10">
          <Radio className="h-5 w-5 text-blue-500 dark:text-blue-400" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-foreground">Servidores IPTV</h3>
          <p className="text-xs text-muted-foreground">URLs disponibles para suscripciones IPTV</p>
        </div>
        <button
          onClick={() => handleOpen()}
          className="ml-auto h-9 w-9 rounded-lg bg-blue-500/10 text-blue-500 dark:text-blue-400 hover:bg-blue-500/20 flex items-center justify-center transition-colors"
          title="Agregar servidor"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {iptvAccounts.length === 0 ? (
        <p className="text-muted-foreground text-sm">No hay servidores IPTV configurados.</p>
      ) : (
        <div className="space-y-2">
          {iptvAccounts.map((account) => (
            <div
              key={account.id}
              className="flex items-center justify-between rounded-xl p-3 bg-accent/30 border border-border"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Radio className="h-4 w-4 text-blue-500 dark:text-blue-400 shrink-0" />
                <p className="text-sm font-medium text-foreground truncate">
                  {account.servidor_xtream || "Servidor IPTV"}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {account.url_panel_iptv && (
                  <a
                    href={account.url_panel_iptv}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8 w-8 flex items-center justify-center rounded-lg text-blue-500 dark:text-blue-400 hover:bg-blue-500/10 transition-colors"
                    title="Abrir panel"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg"
                  onClick={() => handleOpen(account)}
                >
                  <Edit className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-red-500 dark:hover:text-red-400 hover:bg-red-500/10 rounded-lg"
                  onClick={() => handleDelete(account.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-md bg-popover border border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground text-lg font-semibold">
              {editingAccount ? "Editar Servidor IPTV" : "Agregar Servidor IPTV"}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {editingAccount ? "Modifica los datos del servidor" : "Ingresa los datos del servidor IPTV"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-foreground text-sm font-medium">Nombre del Servidor</Label>
              <Input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Servidor Principal"
                className="h-11 rounded-xl bg-background border-border text-foreground placeholder:text-muted-foreground"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-foreground text-sm font-medium">URL del Servidor *</Label>
              <Input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="http://ejemplo.com:8080"
                required
                className="h-11 rounded-xl bg-background border-border text-foreground placeholder:text-muted-foreground"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-foreground text-sm font-medium">URL Panel IPTV</Label>
              <Input
                value={urlPanel}
                onChange={(e) => setUrlPanel(e.target.value)}
                placeholder="http://ejemplo.com:panel"
                className="h-11 rounded-xl bg-background border-border text-foreground placeholder:text-muted-foreground"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              variant="outline"
              onClick={handleClose}
              className="rounded-xl border-border text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSave}
              disabled={!url || loading}
              className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-medium"
            >
              {loading ? "Guardando..." : editingAccount ? "Actualizar" : "Agregar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
