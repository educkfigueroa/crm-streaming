/**
 * Caché en memoria del navegador para los datos de cada pestaña.
 * Al volver a una pestaña se muestra al instante lo último cargado y se
 * actualiza en segundo plano (stale-while-revalidate). En el servidor no guarda nada.
 */
const store = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

export function peek<T>(key: string): T | undefined {
  if (typeof window === "undefined") return undefined;
  return store.get(key) as T | undefined;
}

export function cachedFetch<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  if (typeof window === "undefined") return fetcher();
  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const p = fetcher()
    .then((data) => {
      store.set(key, data);
      return data;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** Marca datos como viejos tras un cambio, para que la próxima visita los recargue. */
export function invalidate(...keys: string[]): void {
  for (const k of keys) store.delete(k);
}
