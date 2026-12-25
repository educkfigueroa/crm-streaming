"use client";

import { useEffect } from "react";
import { getPlatform } from "@/lib/platform";

const RIPPLE_TARGETS = '.pressable, [data-slot="button"], [data-ripple]';

/**
 * Efectos nativos por plataforma.
 * - Android: onda (ripple) de Material al tocar botones y elementos tocables.
 */
export function PlatformEffects() {
  useEffect(() => {
    if (getPlatform() !== "android") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onDown = (e: PointerEvent) => {
      const host = (e.target as Element | null)?.closest<HTMLElement>(RIPPLE_TARGETS);
      if (!host || host.hasAttribute("disabled") || host.getAttribute("aria-disabled") === "true") return;

      const rect = host.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      const style = getComputedStyle(host);
      if (style.position === "static") host.style.position = "relative";
      if (style.overflow === "visible") host.style.overflow = "hidden";

      const ripple = document.createElement("span");
      ripple.className = "md-ripple";
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      if (reduce) ripple.style.animationDuration = "1ms";
      host.appendChild(ripple);

      const fade = () => {
        ripple.classList.add("md-ripple-out");
        setTimeout(() => ripple.remove(), 300);
      };
      host.addEventListener("pointerup", fade, { once: true });
      host.addEventListener("pointercancel", fade, { once: true });
      host.addEventListener("pointerleave", fade, { once: true });
    };

    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  return null;
}
