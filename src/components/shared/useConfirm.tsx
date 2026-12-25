"use client";

import { useCallback, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  /** "destructive" para borrar; "default" para guardar cambios. */
  tone?: "destructive" | "default";
};

type PendingConfirm = ConfirmOptions & { resolve: (ok: boolean) => void };

/**
 * Reemplazo accesible de window.confirm().
 * Uso: const [confirmDialog, confirm] = useConfirm();
 *      if (await confirm({ title: "..." })) { ... }
 *      y renderizar {confirmDialog} en el JSX.
 */
export function useConfirm() {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const pendingRef = useRef<PendingConfirm | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      const next = { ...options, resolve };
      pendingRef.current = next;
      setPending(next);
    });
  }, []);

  const close = (ok: boolean) => {
    pendingRef.current?.resolve(ok);
    pendingRef.current = null;
    setPending(null);
  };

  const dialog = (
    <Dialog open={pending !== null} onOpenChange={(open) => { if (!open) close(false); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{pending?.title}</DialogTitle>
          {pending?.description && (
            <DialogDescription>{pending.description}</DialogDescription>
          )}
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button
            variant={pending?.tone === "default" ? "default" : "destructive"}
            onClick={() => close(true)}
          >
            {pending?.confirmLabel ?? "Eliminar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return [dialog, confirm] as const;
}
