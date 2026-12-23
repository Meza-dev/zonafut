import { useSyncExternalStore } from 'react';
import { leagueById, START } from './leagues';

export type FavTeam = { id: string; name: string; logo?: string; slug: string };
export type FavPlayer = { id: string; name: string; team: FavTeam };
/** Todo lo que elige el usuario. Se guarda solo en este dispositivo. */
export type Settings = {
  followed: string[]; platforms: Record<string, string>; teams: FavTeam[]; players: FavPlayer[];
  onlyMine: boolean; forecasts: boolean; hideScores: boolean;
};
// Nombre anterior de la app: cambiarlo borraría los favoritos guardados.
const KEY = 'futbol.settings';
const defaults: Settings = { followed: START.map((l) => l.id), platforms: {}, teams: [], players: [], onlyMine: false, forecasts: true, hideScores: false };

const text = (x: unknown): x is string => typeof x === 'string';
const team = (x: unknown): x is FavTeam => { const t = x as FavTeam; return !!t && text(t.id) && text(t.name) && text(t.slug) && (t.logo === undefined || /^https:\/\//.test(t.logo)); };
/** Acepta solo campos conocidos y bien formados: el texto puede venir de un archivo. */
export function readSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const list = <T,>(x: unknown, ok: (v: unknown) => v is T, fallback: T[]) => (Array.isArray(x) ? x.filter(ok) : fallback);
  const flag = (k: 'onlyMine' | 'forecasts' | 'hideScores') => (typeof r[k] === 'boolean' ? r[k] : defaults[k]);
  return {
    followed: list(r.followed, (x): x is string => text(x) && leagueById.has(x), defaults.followed),
    platforms: r.platforms && typeof r.platforms === 'object' ? Object.fromEntries(Object.entries(r.platforms).filter(([, v]) => text(v))) : {},
    teams: list(r.teams, team, []),
    players: list(r.players, (x): x is FavPlayer => { const p = x as FavPlayer; return !!p && text(p.id) && text(p.name) && team(p.team); }, []),
    onlyMine: flag('onlyMine'), forecasts: flag('forecasts'), hideScores: flag('hideScores'),
  };
}
function load(): Settings {
  try { return readSettings(JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { return defaults; }
}
let current = load();
const listeners = new Set<() => void>();

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* sin almacenamiento: vale para esta visita */ }
  listeners.forEach((l) => l());
}
const toggle = <T extends { id: string }>(list: T[], item: T) =>
  (list.some((x) => x.id === item.id) ? list.filter((x) => x.id !== item.id) : [...list, item]);
export const toggleLeague = (id: string) => updateSettings({
  followed: current.followed.includes(id) ? current.followed.filter((x) => x !== id) : [...current.followed, id] });
export const toggleTeam = ({ id, name, logo, slug }: FavTeam) => updateSettings({ teams: toggle(current.teams, { id, name, logo, slug }) });
export const togglePlayer = ({ id, name, team: t }: FavPlayer) =>
  updateSettings({ players: toggle(current.players, { id, name, team: { id: t.id, name: t.name, logo: t.logo, slug: t.slug } }) });
/** Si un jugador que sigues cambió de club, guarda el nuevo. */
export const movePlayer = (id: string, { id: teamId, name, logo, slug }: FavTeam) =>
  updateSettings({ players: current.players.map((p) => (p.id === id ? { ...p, team: { id: teamId, name, logo, slug } } : p)) });
export const useSettings = () => useSyncExternalStore(
  (l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
