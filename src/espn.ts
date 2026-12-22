// Único módulo que conoce el formato de ESPN (API no oficial).
// Si cambia o hay que usar otra fuente, solo se toca este archivo.
import { leagueById } from './leagues';

const BASE = 'https://site.api.espn.com/apis';
/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;

export type Phase = 'pre' | 'in' | 'post';
export type Side = { id: string; name: string; logo?: string; score?: string; shootout?: number };
export type Match = {
  id: string; date: string; leagueId: string; leagueName: string;
  phase: Phase; status: string; played: boolean; home: Side; away: Side; tvUS: string[];
};
export type MatchEvent = { id: string; minute: string; kind: 'goal' | 'yellow' | 'red' | 'sub'; text: string; side?: 'home' | 'away' };
export type StatRow = { key: string; label: string; home: number; away: number; percent: boolean };
export type Player = { id: string; name: string; jersey: string; position: string; starter: boolean; subbedIn: boolean; subbedOut: boolean };
export type Lineup = { formation?: string; players: Player[] };
export type MatchDetail = { match: Match; venue?: string; events: MatchEvent[]; stats: StatRow[]; home?: Lineup; away?: Lineup };
export type TableRow = { id: string; name: string; logo?: string; rank: number; played: number; wins: number; draws: number; losses: number; diff: string; points: number; note?: string };
export type Standings = { groups: { name: string; rows: TableRow[] }[]; seasons: { year: number; label: string }[]; year: number };
export type Leader = { id: string; name: string; team: string; value: number; matches?: number };

async function get(path: string, params: Record<string, string>, signal?: AbortSignal): Promise<Raw> {
  // Sin `lang=es`: ese feed omite ligas y llega atrasado en los partidos en vivo.
  const query = new URLSearchParams(params);
  const res = await fetch(`${BASE}${path}?${query}`, { signal });
  if (!res.ok) throw new Error(`ESPN respondió ${res.status}`);
  return res.json();
}

const leagueIdOf = (uid = '') => /~l:(\d+)/.exec(uid)?.[1] ?? '';

function parseSide(c: Raw, played: boolean): Side {
  return {
    id: String(c.team.id), name: c.team.shortDisplayName ?? c.team.displayName,
    logo: c.team.logo ?? c.team.logos?.[0]?.href,
    score: played ? String(c.score ?? '') : undefined,
    shootout: c.shootoutScore,
  };
}

const STATUS: Record<string, string> = {
  STATUS_FULL_TIME: 'Final', STATUS_FINAL_AET: 'Final (alargue)', STATUS_FINAL_PEN: 'Final (penales)',
  STATUS_HALFTIME: 'Entretiempo', STATUS_POSTPONED: 'Postergado', STATUS_CANCELED: 'Cancelado',
  STATUS_ABANDONED: 'Abandonado', STATUS_SUSPENDED: 'Suspendido', STATUS_DELAYED: 'Demorado',
};

export function parseMatch(e: Raw): Match {
  const comp = e.competitions[0];
  const type = (e.status ?? comp.status).type;
  const phase = type.state as Phase;
  // Suspendidos y postergados llegan como "post" pero sin completar.
  const played = phase === 'in' || (phase === 'post' && type.completed);
  const side = (w: string) => parseSide(comp.competitors.find((c: Raw) => c.homeAway === w), played);
  const leagueId = leagueIdOf(e.uid);
  const names = (comp.geoBroadcasts ?? comp.broadcasts ?? [])
    .map((b: Raw) => b.media?.shortName ?? b.media?.name).filter(Boolean) as string[];
  return {
    id: String(e.id), date: comp.date ?? e.date, leagueId,
    leagueName: leagueById.get(leagueId)?.name ?? comp.altGameNote ?? 'Otros',
    phase, status: STATUS[type.name] ?? type.shortDetail ?? type.detail ?? type.description, played,
    home: side('home'), away: side('away'), tvUS: [...new Set(names)],
  };
}

/** Arma el texto en español con los participantes; si faltan, deja el original. */
function eventText(e: Raw, kind: MatchEvent['kind']): string {
  const [a, b] = (e.participants ?? []).map((p: Raw) => p.athlete?.displayName) as (string | undefined)[];
  const type: string = e.type?.type ?? '';
  if (!a) return e.shortText ?? e.text ?? '';
  if (kind === 'sub') return b ? `Entra ${a}, sale ${b}${/injury/i.test(e.text ?? '') ? ' por lesión' : ''}` : a;
  if (kind !== 'goal') return a;
  if (type.includes('own')) return `${a} (en contra)`;
  if (type.includes('penalty')) return `${a} (de penal)`;
  return b ? `${a}, asistencia de ${b}` : a;
}

export function parseEvents(raw: Raw[], homeId: string): MatchEvent[] {
  return raw.flatMap((e): MatchEvent[] => {
    const type: string = e.type?.type ?? '';
    const kind = e.scoringPlay ? 'goal' : type.includes('red') ? 'red'
      : type.includes('yellow') ? 'yellow' : type === 'substitution' ? 'sub' : null;
    if (!kind) return [];
    return [{
      id: String(e.id), minute: e.clock?.displayValue ?? '', kind,
      text: eventText(e, kind),
      side: e.team ? (String(e.team.id) === homeId ? 'home' : 'away') : undefined,
    }];
  });
}

const STATS: [string, string][] = [
  ['possessionPct', 'Posesión'], ['totalShots', 'Remates'], ['shotsOnTarget', 'Al arco'],
  ['blockedShots', 'Bloqueados'], ['wonCorners', 'Córners'], ['saves', 'Atajadas'],
  ['totalPasses', 'Pases'], ['passPct', 'Precisión de pases'], ['totalCrosses', 'Centros'],
  ['totalTackles', 'Entradas'], ['interceptions', 'Intercepciones'], ['foulsCommitted', 'Faltas'],
  ['offsides', 'Offsides'], ['yellowCards', 'Amarillas'], ['redCards', 'Rojas'],
];

export function parseStats(teams: Raw[] = []): StatRow[] {
  const read = (side: string) => new Map<string, number>(
    (teams.find((t) => t.homeAway === side)?.statistics ?? [])
      .map((s: Raw) => [s.name, parseFloat(s.displayValue)]));
  const home = read('home'), away = read('away');
  return STATS.flatMap(([key, label]) => {
    const h = home.get(key), a = away.get(key);
    if (h === undefined || a === undefined || Number.isNaN(h) || Number.isNaN(a)) return [];
    // ESPN da la posesión en 0–100, pero la precisión de pases en 0–1.
    const scale = key === 'passPct' ? 100 : 1;
    return [{ key, label, home: Math.round(h * scale), away: Math.round(a * scale), percent: key.endsWith('Pct') }];
  });
}

function parseLineup(r: Raw): Lineup | undefined {
  if (!r?.roster?.length) return undefined;
  return {
    formation: r.formation,
    players: r.roster.map((p: Raw) => ({
      id: String(p.athlete.id), name: p.athlete.displayName, jersey: p.jersey ?? '',
      position: p.position?.abbreviation ?? '', starter: !!p.starter,
      subbedIn: !!p.subbedIn, subbedOut: !!p.subbedOut,
    })),
  };
}

export function parseDetail(j: Raw): MatchDetail {
  const comp = j.header.competitions[0];
  const match = parseMatch({
    ...j.header,
    competitions: [{ ...comp, altGameNote: j.header.league?.name, broadcasts: j.broadcasts }],
  });
  const roster = (w: string) => parseLineup(j.rosters?.find((r: Raw) => r.homeAway === w));
  return {
    match, venue: j.gameInfo?.venue?.fullName,
    events: parseEvents(j.keyEvents ?? [], match.home.id),
    stats: match.phase === 'pre' ? [] : parseStats(j.boxscore?.teams),
    home: roster('home'), away: roster('away'),
  };
}

export function parseStandings(j: Raw): Standings {
  const groups: Raw[] = j.children?.length ? j.children : j.standings ? [j] : [];
  return {
    groups: groups.filter((g) => g.standings?.entries?.length).map((g) => ({
      name: g.name,
      rows: g.standings.entries.map((e: Raw): TableRow => {
        const s = new Map<string, Raw>(e.stats.map((x: Raw) => [x.name, x]));
        const n = (k: string) => Number(s.get(k)?.value ?? s.get(k)?.displayValue ?? 0);
        return {
          id: String(e.team.id), name: e.team.shortDisplayName ?? e.team.displayName, logo: e.team.logos?.[0]?.href,
          rank: n('rank'), played: n('gamesPlayed'), wins: n('wins'), draws: n('ties'), losses: n('losses'),
          diff: s.get('pointDifferential')?.displayValue ?? '0', points: n('points'), note: e.note?.description,
        };
      }).sort((a: TableRow, b: TableRow) => a.rank - b.rank),
    })),
    seasons: (j.seasons ?? []).map((s: Raw) => ({ year: s.year, label: s.seasonYears ?? String(s.year) })),
    year: groups[0]?.standings?.season ?? j.season?.year,
  };
}

export function parseLeaders(j: Raw, name: 'goalsLeaders' | 'assistsLeaders'): Leader[] {
  const cat = j.stats?.find((s: Raw) => s.name === name);
  return (cat?.leaders ?? []).slice(0, 25).map((l: Raw) => ({
    id: String(l.athlete.id), name: l.athlete.displayName, team: l.athlete.team?.displayName ?? '',
    value: l.value, matches: Number(/M: (\d+)/.exec(l.shortDisplayValue ?? '')?.[1]) || undefined,
  }));
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

/** ESPN agrupa por día de EE. UU.: se piden los días vecinos y se filtra por la fecha local. */
export async function fetchDay(day: string, signal?: AbortSignal): Promise<Match[]> {
  const pages = await Promise.all([-1, 0, 1].map((n) =>
    get('/site/v2/sports/soccer/all/scoreboard', { dates: addDays(day, n).replaceAll('-', ''), limit: '400' }, signal)));
  const all = new Map<string, Match>();
  for (const e of pages.flatMap((p) => p.events ?? [])) {
    const m = parseMatch(e);
    if (dayKey(new Date(m.date)) === day) all.set(m.id, m);
  }
  return [...all.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Partidos de una liga en un mes ("2026-12"). */
export async function fetchMonth(slug: string, month: string, signal?: AbortSignal): Promise<Match[]> {
  const j = await get(`/site/v2/sports/soccer/${slug}/scoreboard`, { dates: month.replace('-', ''), limit: '400' }, signal);
  return ((j.events ?? []) as Raw[]).map(parseMatch).sort((a, b) => a.date.localeCompare(b.date));
}

export const fetchDetail = async (id: string, signal?: AbortSignal) =>
  parseDetail(await get('/site/v2/sports/soccer/all/summary', { event: id }, signal));
const season = (year?: number): Record<string, string> => (year ? { season: String(year) } : {});
export const fetchStandings = async (slug: string, year?: number, signal?: AbortSignal) =>
  parseStandings(await get(`/v2/sports/soccer/${slug}/standings`, season(year), signal));
export const fetchLeaders = async (slug: string, year?: number, signal?: AbortSignal) => {
  const j = await get(`/site/v2/sports/soccer/${slug}/statistics`, season(year), signal);
  return { goals: parseLeaders(j, 'goalsLeaders'), assists: parseLeaders(j, 'assistsLeaders') };
};
