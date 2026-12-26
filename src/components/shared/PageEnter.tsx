"use client";

import { usePathname } from "next/navigation";

/**
 * Entrada suave de cada sección: el contenido aparece con un leve desvanecido
 * y un desplazamiento corto. La cabecera y la barra inferior no se mueven.
 * La clave por ruta hace que la animación se repita en cada cambio de sección.
 */
export function PageEnter({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
