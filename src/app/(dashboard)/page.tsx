import { cache, Suspense } from "react";
import { connection } from "next/server";
import {
  getDashboardStats,
  getMonthlyRevenue,
  getFinancialSummary,
  getCalendarSubscriptions,
  getTodayAgenda,
} from "@/lib/actions/dashboard";
import { StatsCards } from "@/components/dashboard/StatsCards";
import {
  RevenueChart,
  StatusPieChart,
} from "@/components/dashboard/LazyCharts";
import { ExpirationCalendar } from "@/components/dashboard/ExpirationCalendar";
import { CollapsibleSection } from "@/components/dashboard/CollapsibleSection";
import { DashboardRefresh } from "@/components/dashboard/DashboardRefresh";
import { TodayAgenda } from "@/components/hoy/TodayAgenda";
import { PageTitle } from "@/components/shared/PageTitle";
import { Reveal } from "@/components/motion/Reveal";
import { formatDateOnly, todayDateOnly } from "@/lib/utils";
import { Calendar, PieChart } from "lucide-react";

async function AgendaSection() {
  const agenda = await getTodayAgenda();
  return (
    <Reveal delay={0.1}>
      <TodayAgenda agenda={agenda} />
    </Reveal>
  );
}

// Una sola consulta por petición aunque la usen dos secciones.
const loadSummary = cache(async () => {
  const [stats, monthlyRevenue, financial, calendarSubs] = await Promise.all([
    getDashboardStats(),
    getMonthlyRevenue(),
    getFinancialSummary(),
    getCalendarSubscriptions(),
  ]);
  return { stats, monthlyRevenue, financial, calendarSubs };
});

async function StatsSection() {
  const { stats, monthlyRevenue } = await loadSummary();
  return (
    <section aria-label="Resumen" className="space-y-3">
      <Reveal y={16}>
        <h2 className="text-title-2 text-foreground">Resumen</h2>
      </Reveal>
      <StatsCards
        stats={stats}
        revenueData={monthlyRevenue.map((d) => d.total)}
        compact
      />
    </section>
  );
}

async function ChartsSection() {
  const { stats, monthlyRevenue, financial, calendarSubs } =
    await loadSummary();
  return (
    <>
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
            defaultOpen={false}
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
            defaultOpen={false}
          >
            <StatusPieChart
              activas={stats.suscripcionesActivas}
              porVencer={stats.porVencer}
              vencidas={stats.vencidas}
            />
          </CollapsibleSection>
        </Reveal>
      </div>
    </>
  );
}

function AgendaSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="skeleton h-5 w-56" />
      <div className="skeleton h-4 w-28" />
      <div className="skeleton h-[180px] w-full rounded-2xl" />
    </div>
  );
}

function SummarySkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="skeleton h-7 w-32" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-[108px] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export default async function TodayPage() {
  // La fecha de hoy depende de la petición: nunca se prerenderiza en el build.
  await connection();
  const fecha = formatDateOnly(todayDateOnly(), "es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <DashboardRefresh>
      <div className="space-y-8">
        <PageTitle
          title="Hoy"
          subtitle={fecha.charAt(0).toUpperCase() + fecha.slice(1)}
        />

        {/* Celular: una columna. Escritorio ancho: agenda a la izquierda y resumen fijo
            a la derecha. La agenda llega primero; lo demás se transmite después. */}
        <div className="space-y-8 xl:grid xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start xl:gap-10 xl:space-y-0">
          <Suspense fallback={<AgendaSkeleton />}>
            <AgendaSection />
          </Suspense>
          <aside className="xl:sticky xl:top-20">
            <Suspense fallback={<SummarySkeleton />}>
              <StatsSection />
            </Suspense>
          </aside>
        </div>

        <Suspense fallback={null}>
          <ChartsSection />
        </Suspense>
      </div>
    </DashboardRefresh>
  );
}
