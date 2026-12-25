import { connection } from "next/server";
import {
  getDashboardStats,
  getMonthlyRevenue,
  getFinancialSummary,
  getCalendarSubscriptions,
} from "@/lib/actions/dashboard";
import { StatsCards } from "@/components/dashboard/StatsCards";
import {
  RevenueChart,
  StatusPieChart,
} from "@/components/dashboard/LazyCharts";
import { ExpirationCalendar } from "@/components/dashboard/ExpirationCalendar";
import { CollapsibleSection } from "@/components/dashboard/CollapsibleSection";
import { PageTitle } from "@/components/shared/PageTitle";
import { Reveal } from "@/components/motion/Reveal";
import { Calendar, PieChart } from "lucide-react";

export default async function StatsPage() {
  await connection();
  const [stats, monthlyRevenue, financial, calendarSubs] = await Promise.all([
    getDashboardStats(),
    getMonthlyRevenue(),
    getFinancialSummary(),
    getCalendarSubscriptions(),
  ]);

  return (
    <div className="space-y-8">
      <PageTitle title="Estadísticas" subtitle="Cómo va tu negocio" />

      <StatsCards
        stats={stats}
        revenueData={monthlyRevenue.map((d) => d.total)}
      />

      <Reveal y={40}>
        <RevenueChart data={monthlyRevenue} financial={financial} />
      </Reveal>

      <div className="grid gap-8 xl:grid-cols-2">
        <Reveal y={32}>
          <CollapsibleSection
            title="Calendario de vencimientos"
            subtitle="Vista mensual"
            icon={
              <Calendar className="h-5 w-5 text-amber-500 dark:text-amber-400" />
            }
            defaultOpen
          >
            <ExpirationCalendar subscriptions={calendarSubs} />
          </CollapsibleSection>
        </Reveal>
        <Reveal y={32}>
          <CollapsibleSection
            title="Estado de suscripciones"
            subtitle="Distribución actual"
            icon={
              <PieChart className="h-5 w-5 text-emerald-500 dark:text-emerald-400" />
            }
            defaultOpen
          >
            <StatusPieChart
              activas={stats.suscripcionesActivas}
              porVencer={stats.porVencer}
              vencidas={stats.vencidas}
            />
          </CollapsibleSection>
        </Reveal>
      </div>
    </div>
  );
}
