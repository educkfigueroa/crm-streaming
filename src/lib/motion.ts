import type { Transition } from "motion/react";

/** Curvas de tiempo. `apple`: la de los sitios de Apple (arranque rápido, frenado muy largo). */
export const ease = {
  apple: [0.16, 1, 0.3, 1] as [number, number, number, number],
  ios: [0.32, 0.72, 0, 1] as [number, number, number, number],
};

/**
 * Curvas de resorte compartidas por toda la app. Las interacciones duran ~450 ms como
 * máximo; las apariciones al hacer scroll, hasta ~900 ms. Todas se pueden interrumpir.
 */
export const spring = {
  /** Cambios de posición o tamaño (indicadores, listas que se reordenan). */
  layout: { type: "spring", stiffness: 520, damping: 42, mass: 0.9 } satisfies Transition,
  /** Elementos que entran o salen (filas, tarjetas). */
  gentle: { type: "spring", stiffness: 380, damping: 36 } satisfies Transition,
  /** Respuesta táctil breve (íconos que rebotan). */
  snappy: { type: "spring", stiffness: 700, damping: 30 } satisfies Transition,
} as const;

/** Salida de una fila de lista: se desliza, se desvanece y cierra su espacio. */
export const rowExit = {
  opacity: 0,
  x: -24,
  height: 0,
  paddingTop: 0,
  paddingBottom: 0,
  transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] },
} as const;
