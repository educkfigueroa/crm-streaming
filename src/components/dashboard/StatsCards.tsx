import { RevealGroup, RevealItem } from "@/components/motion/Reveal";
import Link from "next/link";
import { Tv, Users, Shield, AlertTriangle } from "lucide-react";
import type { DashboardStats } from "@/types";
import { AnimatedCounter } from "./AnimatedCounter";
import { MiniSparkline } from "./MiniSparkline";

interface StatsCardsProps {
  /** En la columna lateral de escritorio: siempre 2 columnas. */
  compact?: boolean;
  stats: DashboardStats;
  revenueData?: number[];
}

export function StatsCards({
  stats,
  revenueData = [],
  compact = false,
}: StatsCardsProps) {
  const cards = [
    {
      title: "Cuentas",
      value: stats.totalCuentas,
      icon: Tv,
      color: "text-blue-500 dark:text-blue-400",
      iconBg: "bg-blue-500/10",
      accent: "from-blue-500/20 to-transparent",
      shadow: "shadow-blue-500/5",
      sparkColor: "#3b82f6",
      href: "/cuentas",
    },
    {
      title: "Clientes",
      value: stats.totalClientes,
      icon: Users,
      color: "text-blue-500 dark:text-blue-400",
      iconBg: "bg-blue-500/10",
      accent: "from-blue-500/20 to-transparent",
      shadow: "shadow-blue-500/5",
      sparkColor: "#a855f7",
      href: "/clientes",
    },
    {
      title: "Activas",
      value: stats.suscripcionesActivas,
      icon: Shield,
      color: "text-emerald-500 dark:text-emerald-400",
      iconBg: "bg-emerald-500/10",
      accent: "from-emerald-500/20 to-transparent",
      shadow: "shadow-emerald-500/5",
      sparkColor: "#10b981",
      href: "/suscripciones?estado=Activo",
    },
    {
      title: "Por Vencer",
      value: stats.porVencer,
      icon: AlertTriangle,
      color: "text-amber-500 dark:text-amber-400",
      iconBg: "bg-amber-500/10",
      accent: "from-amber-500/20 to-transparent",
      shadow: "shadow-amber-500/5",
      sparkColor: "#f59e0b",
      href: "/suscripciones?estado=Por%20Vencer",
    },
  ];

  return (
    <RevealGroup
      className={
        compact
          ? "grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-2"
          : "grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      }
      stagger={0.07}
    >
      {cards.map((card) => (
        <RevealItem key={card.title}>
          <Link
            href={card.href}
            className="group pressable relative block h-full overflow-hidden rounded-2xl bg-card p-4 shadow-card transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:p-6 md:hover:-translate-y-1"
          >
            <div
              className={`absolute inset-0 bg-gradient-to-br ${card.accent} opacity-0 group-hover:opacity-100 transition-opacity duration-500`}
            />
            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-[10px] sm:text-xs font-medium text-muted-foreground tracking-wide uppercase">
                  {card.title}
                </p>
                <p
                  className={`mt-1.5 sm:mt-2 text-2xl sm:text-3xl font-bold tracking-tight ${card.color}`}
                >
                  <AnimatedCounter value={card.value} />
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div
                  className={`flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl ${card.iconBg} transition-all duration-300 group-hover:scale-110 group-hover:rotate-3`}
                >
                  <card.icon
                    className={`h-4 w-4 sm:h-5 sm:w-5 ${card.color}`}
                  />
                </div>
                <div className="hidden sm:block">
                  <MiniSparkline
                    data={
                      revenueData.length
                        ? revenueData
                        : [0, 0, 0, 0, 0, 0, card.value]
                    }
                    color={card.sparkColor}
                    height={24}
                    width={60}
                  />
                </div>
              </div>
            </div>
            <div className="relative mt-2 sm:mt-3 text-[10px] sm:text-xs text-muted-foreground group-hover:text-foreground transition-colors duration-300">
              Ver detalle →
            </div>
          </Link>
        </RevealItem>
      ))}
    </RevealGroup>
  );
}
