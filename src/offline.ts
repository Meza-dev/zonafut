import { useSyncExternalStore } from 'react';

// Guarda cada respuesta con su hora. Si la red falla se usa la copia, y la app sabe que es vieja.
const NAME = 'datos', AT = 'x-guardado', MAX = 500, TIMEOUT = 10_000;
const old = new Map<string, number>();
const listeners = new Set<() => void>();
let version = 0;
const changed = () => { version++; listeners.forEach((l) => l()); };

const open = async () => { try { return typeof caches === 'undefined' ? null : await caches.open(NAME); } catch { return null; } };
const savedAt = (r: Response) => Number(r.headers.get(AT)) || 0;

async function save(cache: Cache, url: string, res: Response) {
  try { await cache.put(url, new Response(res.body, { headers: { 'content-type': 'application/json', [AT]: String(Date.now()) } })); } catch { /* sin espacio: se sigue sin copia */ }
}
async function request(url: string, signal?: AbortSignal) {
  const c = new AbortController();
  const stop = () => c.abort();
  signal?.addEventListener('abort', stop);
  const timer = setTimeout(stop, TIMEOUT);
  try { return await fetch(url, { signal: c.signal }); } finally { clearTimeout(timer); signal?.removeEventListener('abort', stop); }
}

/** Red primero. Con `fresh`, una copia más nueva que esos milisegundos evita el pedido. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function load(url: string, signal?: AbortSignal, fresh = 0): Promise<any> {
  const cache = await open();
  if (fresh) {
    const hit = await cache?.match(url);
    if (hit && Date.now() - savedAt(hit) < fresh) return hit.json();
  }
  try {
    const res = await request(url, signal);
    if (!res.ok) throw new Error(`ESPN respondió ${res.status}`);
    if (cache) void save(cache, url, res.clone());
    const data = await res.json();
    if (old.delete(url)) changed();
    return data;
  } catch (e) {
    if (signal?.aborted) throw e;
    const hit = await cache?.match(url);
    if (!hit) throw e;
    old.set(url, savedAt(hit));
    changed();
    return hit.json();
  }
}
export const isOld = (url: string) => old.has(url);
export const anyOld = () => old.size > 0;
/** Hora de la copia más vieja entre las direcciones que cumplen la condición. */
export function useOldest(match: (url: string) => boolean): number | null {
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => version);
  const times = [...old].filter(([url]) => match(url)).map(([, t]) => t);
  return times.length ? Math.min(...times) : null;
}
/** Borra las copias más antiguas y la caché que usaba la versión anterior. */
export async function tidy() {
  const cache = await open();
  if (!cache) return;
  await caches.delete('espn');
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX)).map((k) => cache.delete(k)));
}
