import type { ReactNode } from "react";
import { AppearanceSettings } from "./AppearanceSettings";
import { NotificationSettings } from "./NotificationSettings";
import { DataSettings } from "./DataSettings";
import { PageTitle } from "@/components/shared/PageTitle";
import { Reveal } from "@/components/motion/Reveal";

/** Ajustes en tres grupos cortos, como en Ajustes del iPhone. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal y={20}>
      <section className="space-y-2">
        <h2 className="px-4 text-footnote font-semibold tracking-wide text-muted-foreground uppercase">{title}</h2>
        <div className="rounded-2xl bg-card p-4 shadow-card sm:p-5">{children}</div>
      </section>
    </Reveal>
  );
}

export function SettingsView() {
  return (
    <div className="space-y-6">
      <PageTitle title="Configuración" />
      <Group title="Apariencia">
        <AppearanceSettings />
      </Group>
      <Group title="Avisos">
        <NotificationSettings />
      </Group>
      <Group title="Datos">
        <DataSettings />
      </Group>
    </div>
  );
}
