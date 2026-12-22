import { useSyncExternalStore } from 'react';
import { FEATURED } from './leagues';

/** Ligas seguidas y dónde ve cada una el usuario. Se guarda solo en este dispositivo. */
export type Settings = { followed: string[]; platforms: Record<string, string> };
const KEY = 'futbol.settings';
const defaults: Settings = { followed: FEATURED.map((l) => l.id), platforms: {} };

function load(): Settings {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return defaults; }
}
let current = load();
const listeners = new Set<() => void>();

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* sin almacenamiento: vale para esta visita */ }
  listeners.forEach((l) => l());
}
export const useSettings = () => useSyncExternalStore(
  (l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
