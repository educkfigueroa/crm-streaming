import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AppearanceSettings } from "./AppearanceSettings";
import { NotificationSettings } from "./NotificationSettings";
import { DataSettings } from "./DataSettings";
import { PageTitle } from "@/components/shared/PageTitle";
import { Reveal } from "@/components/motion/Reveal";

export function SettingsView() {
  return (
    <div className="space-y-6">
      <PageTitle
        title="Configuración"
        subtitle="Apariencia y preferencias del CRM"
      />

      <Reveal y={28}>
        <Card>
          <CardHeader>
            <CardTitle>Apariencia</CardTitle>
            <CardDescription>
              Modo claro/oscuro y paleta de color de la aplicación
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AppearanceSettings />
          </CardContent>
        </Card>
      </Reveal>

      <Reveal y={28}>
        <Card>
          <CardHeader>
            <CardTitle>Notificaciones</CardTitle>
            <CardDescription>
              Avisos push cuando una suscripción esté por vencer
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NotificationSettings />
          </CardContent>
        </Card>
      </Reveal>

      <Reveal y={28}>
        <Card>
          <CardHeader>
            <CardTitle>Datos</CardTitle>
            <CardDescription>
              Respaldo de tu información y restablecimiento de preferencias
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataSettings />
          </CardContent>
        </Card>
      </Reveal>
    </div>
  );
}
