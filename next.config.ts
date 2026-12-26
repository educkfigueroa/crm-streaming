import type { NextConfig } from "next";

// Caché del navegador (router cache) para volver a una sección al instante.
// Las secciones de servidor (Hoy, Estadísticas) se reutilizan 2 min; las de cliente, 5 min.
// Las transiciones de vista de Next (startViewTransition) se dejaron fuera: congelaban la pantalla.
const nextConfig: NextConfig = {
  experimental: {
    staleTimes: {
      dynamic: 120,
      static: 300,
    },
  },
};

export default nextConfig;
