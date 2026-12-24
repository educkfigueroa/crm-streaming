import {
  getDashboardStats,
  getMonthlyRevenue,
  getFinancialSummary,
  getCalendarSubscriptions,
  getTodayAgenda,
} from "@/lib/actions/dashboard";
import { StatsCards } from "@/components/dashboard/StatsCards";
import { RevenueChart } from "@/components/dashboard/RevenueChart";
import { StatusPieChart } from "@/components/dashboard/StatusPieChart";
import { ExpirationCalendar } from "@/components/dashboard/ExpirationCalendar";
import { CollapsibleSection } from "@/components/dashboard/CollapsibleSection";
import { DashboardRefresh } from "@/components/dashboard/DashboardRefresh";
import { TodayAgenda } from "@/components/hoy/TodayAgenda";
import { PageTitle } from "@/components/shared/PageTitle";
import { formatDateOnly, todayDateOnly } from "@/lib/utils";
import { Calendar, PieChart } from "lucide-react";

export default async function TodayPage() {
  const [agenda, stats, monthlyRevenue, financial, calendarSubs] = await Promise.all([
    getTodayAgenda(),
    getDashboardStats(),
    getMonthlyRevenue(),
    getFinancialSummary(),
    getCalendarSubscriptions(),
  ]);

  const revenueSparkline = monthlyRevenue.map((d) => d.total);
  const fecha = formatDateOnly(todayDateOnly(), "es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <DashboardRefresh>
      <div className="space-y-8">
        <PageTitle title="Hoy" subtitle={fecha.charAt(0).toUpperCase() + fecha.slice(1)} />

        <TodayAgenda agenda={agenda} />

        <section aria-label="Resumen" className="space-y-3">
          <h2 className="text-title-2 text-foreground">Resumen</h2>
          <StatsCards stats={stats} revenueData={revenueSparkline} />
        </section>

        <RevenueChart data={monthlyRevenue} financial={financial} />

        <CollapsibleSection
          title="Calendario de vencimientos"
          subtitle="Vista mensual"
          icon={<Calendar className="h-5 w-5 text-amber-500 dark:text-amber-400" />}
          defaultOpen={false}
        >
          <ExpirationCalendar subscriptions={calendarSubs} />
        </CollapsibleSection>

        <CollapsibleSection
          title="Estado de suscripciones"
          subtitle="Distribución actual"
          icon={<PieChart className="h-5 w-5 text-emerald-500 dark:text-emerald-400" />}
          defaultOpen={false}
        >
          <StatusPieChart
            activas={stats.suscripcionesActivas}
            porVencer={stats.porVencer}
            vencidas={stats.vencidas}
          />
        </CollapsibleSection>
      </div>
    </DashboardRefresh>
  );
}
