"use client";

import { useEffect, useRef } from "react";
import { getPlatform } from "@/lib/platform";

let counter = 0;

/**
 * En Android, el botón o gesto "atrás" cierra la hoja o diálogo abierto en vez de
 * salir de la pantalla (como en las apps nativas). En iOS y escritorio no hace nada.
 */
export function useBackToClose(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open || getPlatform() !== "android") return;
    const id = `sheet-${++counter}`;
    let closedByBack = false;

    window.history.pushState({ ...window.history.state, crmSheet: id }, "");

    const onPop = () => {
      closedByBack = true;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop, { once: true });

    return () => {
      window.removeEventListener("popstate", onPop);
      // Si se cerró con el botón de la app, se retira la entrada que añadimos.
      if (!closedByBack && window.history.state?.crmSheet === id) {
        window.history.back();
      }
    };
  }, [open]);
}
