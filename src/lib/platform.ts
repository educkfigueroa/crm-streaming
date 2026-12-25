/**
 * Detección de plataforma para adaptar la interfaz:
 * - ios: iPhone y iPad (incluido el iPad que se presenta como Mac).
 * - android: teléfonos y tablets Android.
 * - desktop: todo lo demás.
 *
 * Se ejecuta en <head> antes de pintar, y marca <html data-platform="…">.
 * También marca data-standalone="true" si la app está instalada (PWA).
 */
export type Platform = "ios" | "android" | "desktop";

export const PLATFORM_SCRIPT = `(function(){try{
var ua=navigator.userAgent||"";var d=document.documentElement;
var ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
var android=/Android/i.test(ua);
d.dataset.platform=ios?"ios":android?"android":"desktop";
var sa=window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
if(sa)d.dataset.standalone="true";
}catch(e){}})();`;

export function getPlatform(): Platform {
  if (typeof document === "undefined") return "desktop";
  const p = document.documentElement.dataset.platform;
  return p === "ios" || p === "android" ? p : "desktop";
}

/** Vibración corta de confirmación (solo Android; iOS no la expone a la web). */
export function haptic(pattern: number | number[] = 12): void {
  if (getPlatform() !== "android") return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* sin vibración */
  }
}
