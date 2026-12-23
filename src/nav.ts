import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { dayKey } from './espn';

// Cada entrada del historial lleva su número, para volver al mismo lugar y con las mismas pestañas.
const browser = typeof window !== 'undefined';
let entry = 0, returning = false;
const scrolls = new Map<number, number>();
const kept = new Map<string, unknown>();
const stamp = () => history.replaceState({ ...history.state, entry }, '');

if (browser) {
  history.scrollRestoration = 'manual';
  if (typeof history.state?.entry === 'number') entry = history.state.entry;
  else stamp();
  addEventListener('hashchange', () => {
    const known = history.state?.entry;
    returning = typeof known === 'number';
    if (returning) { entry = known; return; }
    entry++;
    stamp();
    for (const k of scrolls.keys()) if (k >= entry) scrolls.delete(k);
    for (const k of kept.keys()) if (parseInt(k, 10) >= entry) kept.delete(k);
  });
  addEventListener('scroll', () => scrolls.set(entry, scrollY), { passive: true });
}
export const canGoBack = () => entry > 0;
export const useHash = () => useSyncExternalStore(
  (l) => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l); }, () => location.hash);

/** Como useState, pero al volver atrás conserva lo que había. */
export function useKept<T>(key: string, initial: T | (() => T)): [T, (v: T) => void] {
  const [slot] = useState(() => `${entry}:${key}`);
  const [value, set] = useState<T>(() => (kept.has(slot) ? kept.get(slot) as T : initial instanceof Function ? initial() : initial));
  return [value, (v) => { kept.set(slot, v); set(() => v); }];
}

/** Arriba al entrar; al volver, donde estabas, aunque la página tarde en crecer. */
export function useScroll(hash: string) {
  useLayoutEffect(() => {
    const target = returning ? scrolls.get(entry) ?? 0 : 0;
    scrollTo(0, target);
    if (!target || scrollY >= target - 1) return;
    const watch = new ResizeObserver(() => { scrollTo(0, target); if (scrollY >= target - 1) stop(); });
    const stop = () => { watch.disconnect(); clearTimeout(timer); GESTURES.forEach((g) => removeEventListener(g, stop)); };
    const timer = setTimeout(stop, 4000);
    GESTURES.forEach((g) => addEventListener(g, stop, { passive: true }));
    watch.observe(document.body);
    return stop;
  }, [hash]);
}
const GESTURES = ['wheel', 'touchstart', 'keydown'];

export function useTitle(title?: string) {
  useEffect(() => { document.title = title ? `${title} | ZonaFut` : 'ZonaFut'; }, [title]);
}

/** El día de hoy. Cambia solo a medianoche o al volver a la app. */
export function useToday() {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    let timer = 0;
    const check = () => {
      const now = new Date();
      setToday(dayKey(now));
      clearTimeout(timer);
      timer = window.setTimeout(check, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1).getTime() - now.getTime());
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', check); };
  }, []);
  return today;
}
