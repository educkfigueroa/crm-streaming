"use client";

import { motion, useReducedMotion, type Variants } from "motion/react";
import { ease } from "@/lib/motion";

/*
 * Movimiento al estilo de apple.com:
 * - los bloques aparecen al entrar en pantalla, subiendo un poco y pasando de
 *   desenfocado a nítido, con una curva larga y suave (expo out);
 * - los grupos aparecen escalonados;
 * - los titulares se revelan palabra por palabra.
 * Con "Reducir movimiento" solo queda un fundido corto.
 */

// El observador sin raíz usa la ventana y también detecta elementos dentro de
// #app-scroll (el contenedor con scroll de la app).
const VIEWPORT = { once: true, margin: "0px 0px -12% 0px" } as const;

const blurUp = (y: number, reduce: boolean, delay = 0): Variants => ({
  hidden: reduce ? { opacity: 0 } : { opacity: 0, y, filter: "blur(8px)" },
  shown: reduce
    ? { opacity: 1, transition: { duration: 0.2, delay } }
    : {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        transition: { duration: 0.9, ease: ease.apple, delay },
      },
});

/** Bloque que aparece al entrar en pantalla. */
export function Reveal({
  children,
  delay = 0,
  y = 24,
  className,
  as = "div",
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: "div" | "section" | "li";
}) {
  const reduce = !!useReducedMotion();
  const Comp = motion[as];
  const variants = blurUp(y, reduce, delay);
  return (
    <Comp
      className={className}
      variants={variants}
      initial="hidden"
      whileInView="shown"
      viewport={VIEWPORT}
    >
      {children}
    </Comp>
  );
}

/** Contenedor cuyos hijos <RevealItem> aparecen escalonados. */
export function RevealGroup({
  children,
  className,
  stagger = 0.08,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="shown"
      viewport={VIEWPORT}
      variants={{ hidden: {}, shown: { transition: { staggerChildren: stagger, delayChildren: delay } } }}
    >
      {children}
    </motion.div>
  );
}

export function RevealItem({
  children,
  className,
  y = 20,
}: {
  children: React.ReactNode;
  className?: string;
  y?: number;
}) {
  const reduce = !!useReducedMotion();
  return (
    <motion.div className={className} variants={blurUp(y, reduce)}>
      {children}
    </motion.div>
  );
}

/** Titular que se revela palabra por palabra (de desenfocado a nítido). */
export function RevealText({
  text,
  className,
  delay = 0,
  as = "span",
}: {
  text: string;
  className?: string;
  delay?: number;
  as?: "span" | "h1" | "h2" | "p";
}) {
  const reduce = !!useReducedMotion();
  const Comp = motion[as];
  const words = text.split(" ");
  return (
    <Comp
      className={className}
      initial="hidden"
      animate="shown"
      aria-label={text}
      variants={{ hidden: {}, shown: { transition: { staggerChildren: 0.06, delayChildren: delay } } }}
    >
      {words.map((w, i) => (
        <motion.span
          key={`${w}-${i}`}
          aria-hidden
          className="inline-block whitespace-pre"
          variants={blurUp(14, reduce)}
        >
          {w}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </Comp>
  );
}
