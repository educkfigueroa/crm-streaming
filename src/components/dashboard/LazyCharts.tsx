"use client";

import dynamic from "next/dynamic";

/**
 * Recharts pesa bastante: los gráficos se cargan aparte, después del resto de la
 * página, con un esqueleto del mismo tamaño para que nada salte.
 */
export const RevenueChart = dynamic(
  () => import("./RevenueChart").then((m) => m.RevenueChart),
  {
    ssr: false,
    loading: () => <div className="skeleton h-[420px] w-full rounded-2xl" aria-hidden />,
  }
);

export const StatusPieChart = dynamic(
  () => import("./StatusPieChart").then((m) => m.StatusPieChart),
  {
    ssr: false,
    loading: () => <div className="skeleton h-64 w-full rounded-2xl" aria-hidden />,
  }
);
