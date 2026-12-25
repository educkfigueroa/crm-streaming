"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { RevealText, Reveal } from "@/components/motion/Reveal";

interface PageTitleState {
  title: string;
  /** true cuando el título grande ya salió de la pantalla al hacer scroll. */
  collapsed: boolean;
}

const PageTitleContext = createContext<{
  state: PageTitleState;
  setState: (s: PageTitleState) => void;
}>({ state: { title: "", collapsed: false }, setState: () => {} });

export function PageTitleProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PageTitleState>({ title: "", collapsed: false });
  return (
    <PageTitleContext.Provider value={{ state, setState }}>{children}</PageTitleContext.Provider>
  );
}

export function usePageTitle() {
  return useContext(PageTitleContext).state;
}

/**
 * Título grande de página (como en Ajustes de iPhone). Al hacer scroll y salir de
 * la vista, la barra superior muestra el título en pequeño.
 */
export function PageTitle({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const { setState } = useContext(PageTitleContext);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.getElementById("app-scroll");
    const observer = new IntersectionObserver(
      (entries) => setState({ title, collapsed: !entries[0].isIntersecting }),
      { root, threshold: 0, rootMargin: "-56px 0px 0px 0px" }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      setState({ title: "", collapsed: false });
    };
  }, [title, setState]);

  // Ligado al scroll (como los titulares de apple.com): al bajar, el título se
  // desvanece, se encoge un poco y sube mientras pasa a la barra superior.
  const reduce = useReducedMotion();
  const progress = useMotionValue(0);
  useEffect(() => {
    const el = document.getElementById("app-scroll");
    if (!el) return;
    const onScroll = () => progress.set(Math.min(1, Math.max(0, el.scrollTop / 64)));
    onScroll();
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [progress]);
  const opacity = useTransform(progress, [0, 1], [1, 0]);
  const scale = useTransform(progress, [0, 1], [1, reduce ? 1 : 0.94]);
  const y = useTransform(progress, [0, 1], [0, reduce ? 0 : -10]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <motion.div className="min-w-0 origin-left" style={{ opacity, scale, y }}>
        <h1 ref={ref} className="text-large-title text-foreground">
          <RevealText text={title} />
        </h1>
        {subtitle && (
          <Reveal y={8} delay={0.15}>
            <p className="mt-1 text-footnote text-muted-foreground">{subtitle}</p>
          </Reveal>
        )}
      </motion.div>
      {actions && (
        <Reveal y={8} delay={0.2} className="flex shrink-0 items-center gap-2">
          {actions}
        </Reveal>
      )}
    </div>
  );
}
