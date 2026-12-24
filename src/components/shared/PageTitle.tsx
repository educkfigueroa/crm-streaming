"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";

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

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 ref={ref} className="text-large-title text-foreground">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-footnote text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
