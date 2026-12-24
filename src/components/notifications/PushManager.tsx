"use client";

import { usePushNotifications } from "@/hooks/usePushNotifications";
import { Bell, BellOff } from "lucide-react";

export function PushManager() {
  const { isSupported, isSubscribed, loading, subscribe, unsubscribe } =
    usePushNotifications();

  if (!isSupported) return null;

  return (
    <button
      onClick={isSubscribed ? unsubscribe : subscribe}
      disabled={loading}
      title={isSubscribed ? "Desactivar notificaciones" : "Activar notificaciones"}
      aria-label={isSubscribed ? "Desactivar notificaciones" : "Activar notificaciones"}
      className={`pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors duration-150 ${
        loading
          ? "animate-pulse text-muted-foreground"
          : isSubscribed
            ? "text-primary hover:bg-foreground/5"
            : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
      }`}
    >
      {isSubscribed || loading ? (
        <Bell className="h-5 w-5" strokeWidth={1.8} />
      ) : (
        <BellOff className="h-5 w-5" strokeWidth={1.8} />
      )}
    </button>
  );
}
