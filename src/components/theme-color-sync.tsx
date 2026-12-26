"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";

/**
 * Mantiene la barra de estado del teléfono (Android, y Safari en iOS) del mismo
 * color que el fondo de la app, también cuando se cambia el tema a mano.
 */
export function ThemeColorSync() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const bg = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
      if (!bg) return;
      // Solo cambia el color de las etiquetas existentes: React las gestiona
      // (vienen de metadata), y quitarlas rompía la siguiente navegación.
      const existing = document.querySelectorAll('meta[name="theme-color"]');
      if (existing.length) {
        existing.forEach((m) => m.setAttribute("content", bg));
        return;
      }
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.content = bg;
      document.head.appendChild(meta);
    });
    return () => cancelAnimationFrame(id);
  }, [resolvedTheme]);
  return null;
}
