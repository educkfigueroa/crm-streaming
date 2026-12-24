"use client";

import { MotionConfig } from "motion/react";
import { spring } from "@/lib/motion";

/**
 * Configuración global de Motion: respeta "Reducir movimiento" del sistema
 * (las animaciones de posición y escala se desactivan, se mantienen los fundidos).
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={spring.gentle}>
      {children}
    </MotionConfig>
  );
}
