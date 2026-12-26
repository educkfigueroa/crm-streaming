import type { NextConfig } from "next";

// Las transiciones de vista de Next (startViewTransition) dejaban la pantalla
// congelada al cambiar de sección; se desactivan para navegar al instante.
const nextConfig: NextConfig = {};

export default nextConfig;
