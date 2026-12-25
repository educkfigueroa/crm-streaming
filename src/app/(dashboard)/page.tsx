import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { BarChart3, ChevronRight, FileText } from "lucide-react";
import {
  getDashboardStats,
  getMonthlyRevenue,
  getTodayAgenda,
} from "@/lib/actions/dashboard";
import { DashboardRefresh } from "@/components/dashboard/DashboardRefresh";
import { TodayAgenda } from "@/components/hoy/TodayAgenda";
import { PageTitle } from "@/components/shared/PageTitle";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/Reveal";
import { formatDateOnly, todayDateOnly } from "@/lib/utils";

async function AgendaSection() {
  const agenda = await getTodayAgenda();
  return (
    <Reveal delay={0.1}>
      <TodayAgenda agenda={agenda} />
    </Reveal>
  );
}

/** Solo dos números clave y accesos a las vistas de consulta. */
async function MonthSection() {
  const [stats, monthly] = await Promise.all([
    getDashboardStats(),
    getMonthlyRevenue(),
  ]);
  const thisMonth = todayDateOnly().slice(0, 7);
  const cobrado = monthly.find((m) => m.month === thisMonth)?.total ?? 0;
  const mes = formatDateOnly(`${thisMonth}-01`, "es-PE", {
    month: "long",
  }).toLowerCase();

  return (
    <section aria-label="Este mes" className="space-y-3">
      <RevealGroup className="grid grid-cols-2 gap-3" stagger={0.08}>
        <RevealItem className="rounded-2xl bg-card p-4 shadow-card">
          <p className="text-footnote text-muted-foreground">
            Cobrado en {mes}
          </p>
          <p className="mt-1 text-[26px] font-bold tracking-tight tabular-nums text-foreground">
            S/ {cobrado.toFixed(2)}
          </p>
        </RevealItem>
        <RevealItem className="rounded-2xl bg-card p-4 shadow-card">
          <p className="text-footnote text-muted-foreground">
            Perfiles activos
          </p>
          <p className="mt-1 text-[26px] font-bold tracking-tight tabular-nums text-foreground">
            {stats.suscripcionesActivas}
          </p>
        </RevealItem>
      </RevealGroup>

      <Reveal y={12} delay={0.1}>
        <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl bg-card shadow-card">
          {[
            {
              href: "/estadisticas",
              label: "Estadísticas",
              icon: BarChart3,
              tone: "text-blue-500",
            },
            {
              href: "/suscripciones",
              label: "Todas las suscripciones",
              icon: FileText,
              tone: "text-emerald-500",
            },
          ].map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="pressable flex items-center gap-3 px-4 py-3"
              >
                <l.icon
                  className={`h-[18px] w-[18px] ${l.tone}`}
                  strokeWidth={1.9}
                />
                <span className="flex-1 text-[15px] text-foreground">
                  {l.label}
                </span>
                <ChevronRight className="h-4 w-4 text-muted-foreground/60" />
              </Link>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}

function AgendaSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      <div className="skeleton h-5 w-56" />
      <div className="skeleton h-[180px] w-full rounded-2xl" />
    </div>
  );
}

function MonthSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3" aria-hidden>
      <div className="skeleton h-[88px] rounded-2xl" />
      <div className="skeleton h-[88px] rounded-2xl" />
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

        {/* Celular: agenda y luego el mes. Escritorio ancho: agenda a la izquierda y el mes fijo a la derecha. */}
        <div className="space-y-8 xl:grid xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start xl:gap-10 xl:space-y-0">
          <Suspense fallback={<AgendaSkeleton />}>
            <AgendaSection />
          </Suspense>
          <aside className="xl:sticky xl:top-20">
            <Suspense fallback={<MonthSkeleton />}>
              <MonthSection />
            </Suspense>
          </aside>
        </div>
      </div>
    </DashboardRefresh>
  );
}
