// Único módulo que conoce el formato de ESPN (API no oficial).
// Si cambia o hay que usar otra fuente, solo se toca este archivo.
import { leagueById } from './leagues';
import { isOld, load } from './offline';

const BASE = 'https://site.api.espn.com/apis';
const CORE = 'https://sports.core.api.espn.com/v2/sports/soccer';
/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = any;

export type Phase = 'pre' | 'in' | 'post';
export type Side = { id: string; name: string; logo?: string; score?: string; shootout?: number; color?: string; alt?: string; reds: number };
export type Match = {
  id: string; date: string; leagueId: string; leagueName: string;
  phase: Phase; status: string; played: boolean; home: Side; away: Side; tvUS: string[];
  /** Minuto y tiempo de juego (3 en adelante es alargue). */
  minute: number; period: number; neutral: boolean;
};
export type MatchEvent = { id: string; minute: string; period: number; kind: 'goal' | 'yellow' | 'red' | 'sub'; name: string; note: string; score?: string; side?: 'home' | 'away' };
export type StatRow = { key: string; label: string; home: number; away: number; percent: boolean };
export type Player = { id: string; name: string; jersey: string; position: string; starter: boolean; subbedIn: boolean; subbedOut: boolean; stats: Record<string, number> };
/** Lugar del remate en porcentaje: x hacia el arco rival, y desde la derecha de quien ataca. */
export type Shot = { id: string; minute: string; side: 'home' | 'away'; player: string; x: number; y: number; kind: 'goal' | 'target' | 'off' | 'blocked' | 'post' };
export type FormGame = { id: string; date: string; rival: { name: string; logo?: string }; own: number; other: number; result: 'G' | 'E' | 'P'; league: string };
export type Meeting = { id: string; date: string; home: { name: string; score: string }; away: { name: string; score: string }; winner?: string };
export type Lineup = { formation?: string; players: Player[] };
export type MatchDetail = { match: Match; venue?: string; events: MatchEvent[]; stats: StatRow[]; home?: Lineup; away?: Lineup; shots: Shot[]; form: { home: FormGame[]; away: FormGame[] }; h2h: Meeting[] };
export type TableRow = { id: string; name: string; logo?: string; rank: number; played: number; wins: number; draws: number; losses: number; diff: string; points: number; scored: number; conceded: number; note?: string };
export type Standings = { groups: { name: string; rows: TableRow[] }[]; seasons: { year: number; label: string }[]; year: number };
export type Leader = { id: string; name: string; team: string; teamId: string; logo?: string; value: number; matches?: number };
export type TeamInfo = { id: string; name: string; logo?: string; color?: string };
export type Team = TeamInfo & { slug: string; year?: number; past: Match[]; next: Match[] };
export type SquadPlayer = { id: string; name: string; jersey: string; position: string; country: string; age?: number; stats: Record<string, number> };
export type SeasonResult = { year: number; label: string; group: string; groups: number; row: TableRow };
export type Article = { id: string; title: string; text: string; date: string; href: string; language: 'es' | 'en'; athletes: string[] };
export type Found = { teams: (TeamInfo & { slug: string })[]; players: { id: string; name: string; team: TeamInfo & { slug: string } }[] };

type Options = { base?: string; fresh?: number };
const address = (path: string, params: Record<string, string>, base = BASE) => `${base}${path}?${new URLSearchParams(params)}`;
// Sin `lang=es`: ese feed omite ligas y llega atrasado en los partidos en vivo.
const get = (path: string, params: Record<string, string>, signal?: AbortSignal, { base, fresh }: Options = {}): Promise<Raw> =>
  load(address(path, params, base), signal, fresh);
/** Un partido mal formado no debe tirar abajo la lista entera. */
const parseMatches = (events: Raw[] = []): Match[] => events.flatMap((e) => { try { return [parseMatch(e)]; } catch { return []; } });

const leagueIdOf = (uid = '') => /~l:(\d+)/.exec(uid)?.[1] ?? '';

const hex = (c?: string) => (c && /^[0-9a-f]{6}$/i.test(c) ? `#${c}` : undefined);
function parseSide(c: Raw, played: boolean, reds: number): Side {
  return {
    id: String(c.team.id), name: c.team.shortDisplayName ?? c.team.displayName,
    logo: c.team.logo ?? c.team.logos?.[0]?.href,
    // En el calendario de un equipo el marcador viene como objeto.
    score: played ? String(c.score?.displayValue ?? c.score ?? '') : undefined,
    shootout: c.shootoutScore, color: hex(c.team.color), alt: hex(c.team.alternateColor), reds,
  };
}

const STATUS: Record<string, string> = {
  STATUS_FULL_TIME: 'Final', STATUS_FINAL_AET: 'Final (alargue)', STATUS_FINAL_PEN: 'Final (penales)',
  STATUS_HALFTIME: 'Entretiempo', STATUS_POSTPONED: 'Postergado', STATUS_CANCELED: 'Cancelado',
  STATUS_ABANDONED: 'Abandonado', STATUS_SUSPENDED: 'Suspendido', STATUS_DELAYED: 'Demorado',
};

export function parseMatch(e: Raw): Match {
  const comp = e.competitions[0];
  const state = e.status ?? comp.status;
  const type = state.type;
  const phase = type.state as Phase;
  // Suspendidos y postergados llegan como "post" pero sin completar.
  const played = phase === 'in' || (phase === 'post' && type.completed);
  const side = (w: string) => {
    const c = comp.competitors.find((x: Raw) => x.homeAway === w);
    return parseSide(c, played, (comp.details ?? []).filter((d: Raw) => d.redCard && String(d.team?.id) === String(c.team.id)).length);
  };
  const leagueId = leagueIdOf(e.uid) || String(e.league?.id ?? '');
  const names = (comp.geoBroadcasts ?? comp.broadcasts ?? [])
    .map((b: Raw) => b.media?.shortName ?? b.media?.name).filter(Boolean) as string[];
  return {
    id: String(e.id), date: comp.date ?? e.date, leagueId,
    leagueName: leagueById.get(leagueId)?.name ?? e.league?.name ?? comp.altGameNote ?? 'Otros',
    phase, status: STATUS[type.name] ?? type.shortDetail ?? type.detail ?? type.description, played,
    home: side('home'), away: side('away'), tvUS: [...new Set(names)],
    minute: type.name === 'STATUS_HALFTIME' ? 45 : parseInt(state.displayClock ?? type.shortDetail, 10) || 0,
    period: state.period ?? 0, neutral: !!comp.neutralSite,
  };
}

/** Quién y qué, en español. Si la fuente no trae participantes, queda su texto original. */
function eventText(e: Raw, kind: MatchEvent['kind']): { name: string; note: string } {
  const [a, b] = (e.participants ?? []).map((p: Raw) => p.athlete?.displayName) as (string | undefined)[];
  const type: string = e.type?.type ?? '';
  if (!a) return { name: e.shortText ?? e.text ?? '', note: '' };
  const note = kind === 'sub' ? (b ? `por ${b}${/injury/i.test(e.text ?? '') ? ', lesionado' : ''}` : '')
    : kind !== 'goal' ? ''
    : type.includes('own') ? 'en contra' : type.includes('penalty') ? 'de penal' : b ? `asistencia de ${b}` : '';
  return { name: a, note };
}

export function parseEvents(raw: Raw[], homeId: string): MatchEvent[] {
  const score = { home: 0, away: 0 };
  return raw.flatMap((e): MatchEvent[] => {
    const type: string = e.type?.type ?? '';
    const kind = e.scoringPlay ? 'goal' : type.includes('red') ? 'red'
      : type.includes('yellow') ? 'yellow' : type === 'substitution' ? 'sub' : null;
    if (!kind || e.shootout) return [];
    const side = e.team ? (String(e.team.id) === homeId ? 'home' : 'away') : undefined;
    // Los goles en contra ya vienen asignados al equipo que suma.
    if (kind === 'goal' && side) score[side]++;
    return [{
      id: String(e.id), minute: e.clock?.displayValue ?? '', period: e.period?.number ?? 1, kind, side,
      ...eventText(e, kind), score: kind === 'goal' && side ? `${score.home} – ${score.away}` : undefined,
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
  // La precisión que da la fuente viene redondeada a decenas: se calcula con los pases.
  for (const t of [home, away]) {
    const good = t.get('accuratePasses'), all = t.get('totalPasses');
    if (good !== undefined && all) t.set('passPct', good / all);
  }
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
      stats: Object.fromEntries((p.stats ?? []).map((s: Raw) => [s.name, s.value ?? 0])),
    })),
  };
}

export function parseShots(commentary: Raw[] = [], home: string, away: string): Shot[] {
  return commentary.flatMap(({ play: p }): Shot[] => {
    const type: string = p?.type?.type ?? '';
    const side = p?.team?.displayName === home ? 'home' : p?.team?.displayName === away ? 'away' : null;
    if (!/^(goal|shot|penalty)/.test(type) || /own/.test(type) || p.period?.number === 5 || !side || p.fieldPositionX == null || p.fieldPositionY == null) return [];
    const kind = /goal|scored/.test(type) ? 'goal' : /on-target|saved/.test(type) ? 'target' : /blocked/.test(type) ? 'blocked' : /woodwork/.test(type) ? 'post' : 'off';
    return [{ id: String(p.id), minute: p.clock?.displayValue ?? '', side, player: p.participants?.[0]?.athlete?.displayName ?? '', x: p.fieldPositionX, y: p.fieldPositionY, kind }];
  });
}
const byRaw = (key: string) => (a: Raw, b: Raw) => String(a[key]).localeCompare(String(b[key]));
/** Los cinco anteriores a este partido, el más reciente al final. */
export function parseForm(teams: Raw[] = [], id: string, matchId: string, before: string): FormGame[] {
  const events: Raw[] = teams.find((t) => String(t.team?.id) === id)?.events ?? [];
  return events.filter((e) => String(e.id) !== matchId && new Date(e.gameDate) < new Date(before)).sort(byRaw('gameDate')).slice(-5).map((e) => {
    const home = String(e.homeTeamId) === id;
    const pick = (what: string) => { const v = [Number(e[`homeTeam${what}`] ?? e[`home${what}`]) || 0, Number(e[`awayTeam${what}`] ?? e[`away${what}`]) || 0]; return home ? v : v.reverse(); };
    // `gameResult` cambia de letra según el idioma del feed; el marcador no.
    const [own, other] = pick('Score'), [p, q] = pick('ShootoutScore');
    const diff = own - other || p - q;
    return { id: String(e.id), date: e.gameDate, rival: { name: e.opponent?.displayName ?? '', logo: e.opponent?.logo ?? e.opponentLogo }, own, other, result: diff > 0 ? 'G' : diff < 0 ? 'P' : 'E', league: e.leagueName ?? '' };
  });
}
export function parseMeetings(series: Raw[] = [], matchId: string): Meeting[] {
  const events: Raw[] = series.find((s) => s.type === 'head-to-head')?.events ?? [];
  return events.filter((e) => e.status === 'post' && e.statusType?.completed !== false && String(e.id) !== matchId).sort(byRaw('date')).reverse().map((e) => {
    const side = (w: string) => { const c = e.competitors.find((x: Raw) => x.homeAway === w); return { name: c.team.shortDisplayName ?? c.team.displayName, score: String(c.score ?? '') }; };
    return { id: String(e.id), date: e.date, home: side('home'), away: side('away'), winner: e.competitors.filter((c: Raw) => c.winner).map((c: Raw) => String(c.team.id))[0] };
  });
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
    shots: parseShots(j.commentary, ...(['home', 'away'].map((w) => comp.competitors.find((c: Raw) => c.homeAway === w)?.team.displayName) as [string, string])),
    form: { home: parseForm(j.lastFiveGames, match.home.id, match.id, match.date), away: parseForm(j.lastFiveGames, match.away.id, match.id, match.date) },
    h2h: parseMeetings(j.seasonseries, match.id),
  };
}

export function parseStandings(j: Raw): Standings {
  const groups: Raw[] = j.children?.length ? j.children : j.standings ? [j] : [];
  const year: number = groups[0]?.standings?.season ?? j.season?.year;
  return {
    groups: groups.filter((g) => g.standings?.entries?.length).map((g) => ({
      name: g.name,
      rows: g.standings.entries.map((e: Raw): TableRow => {
        const s = new Map<string, Raw>(e.stats.map((x: Raw) => [x.name, x]));
        const n = (k: string) => Number(s.get(k)?.value ?? s.get(k)?.displayValue ?? 0);
        return {
          id: String(e.team.id), name: e.team.shortDisplayName ?? e.team.displayName, logo: e.team.logos?.[0]?.href,
          rank: n('rank'), played: n('gamesPlayed'), wins: n('wins'), draws: n('ties'), losses: n('losses'),
          diff: s.get('pointDifferential')?.displayValue ?? '0', points: n('points'), scored: n('pointsFor'), conceded: n('pointsAgainst'), note: e.note?.description,
        };
      }).sort((a: TableRow, b: TableRow) => a.rank - b.rank),
    })),
    // Entre temporadas la fuente ya anuncia la que viene, pero la tabla sigue siendo la anterior.
    seasons: ((j.seasons ?? []) as Raw[]).filter((s) => !year || s.year <= year).map((s: Raw) => ({ year: s.year, label: s.seasonYears ?? String(s.year) })),
    year,
  };
}

export function parseLeaders(j: Raw, name: 'goalsLeaders' | 'assistsLeaders'): Leader[] {
  const cat = j.stats?.find((s: Raw) => s.name === name);
  return (cat?.leaders ?? []).slice(0, 25).map((l: Raw) => ({
    id: String(l.athlete.id), name: l.athlete.displayName, team: l.athlete.team?.displayName ?? '',
    teamId: String(l.athlete.team?.id ?? ''), logo: l.athlete.team?.logos?.[0]?.href,
    value: l.value, matches: Number(/M: (\d+)/.exec(l.shortDisplayValue ?? '')?.[1]) || undefined,
  }));
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

/** Una página ya pedida sirve cinco minutos si en ella no se juega nada. */
const pages = new Map<string, { at: number; matches: Match[] }>();
async function fetchPage(date: string, signal?: AbortSignal): Promise<Match[]> {
  const hit = pages.get(date), now = Date.now();
  if (hit && now - hit.at < 5 * 60_000 && !hit.matches.some((m) => m.phase === 'in' || (m.phase === 'pre' && Date.parse(m.date) <= now))) return hit.matches;
  const path = '/site/v2/sports/soccer/all/scoreboard', params = { dates: date, limit: '400' };
  const matches = parseMatches((await get(path, params, signal)).events);
  if (!isOld(address(path, params))) pages.set(date, { at: now, matches });
  return matches;
}

/** ESPN agrupa por día de EE. UU.: se piden los días vecinos y se filtra por la fecha local. */
export async function fetchDay(day: string, signal?: AbortSignal): Promise<Match[]> {
  const found = await Promise.all([-1, 0, 1].map((n) => fetchPage(addDays(day, n).replaceAll('-', ''), signal)));
  const all = new Map<string, Match>();
  for (const m of found.flat()) if (dayKey(new Date(m.date)) === day) all.set(m.id, m);
  return [...all.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Partidos de una liga en un mes ("2026-12"). */
export async function fetchMonth(slug: string, month: string, signal?: AbortSignal): Promise<Match[]> {
  const j = await get(`/site/v2/sports/soccer/${slug}/scoreboard`, { dates: month.replace('-', ''), limit: '400' }, signal);
  return parseMatches(j.events).sort((a, b) => a.date.localeCompare(b.date));
}

export const fetchDetail = async (id: string, signal?: AbortSignal) =>
  parseDetail(await get('/site/v2/sports/soccer/all/summary', { event: id }, signal));
const season = (year?: number): Record<string, string> => (year ? { season: String(year) } : {});
export const fetchStandings = async (slug: string, year?: number, signal?: AbortSignal, fresh = 0) =>
  parseStandings(await get(`/v2/sports/soccer/${slug}/standings`, season(year), signal, { fresh }));
/** Tabla de una fase (`type`) de la temporada; vacía si todavía no empezó. */
export async function fetchStage(slug: string, year: number, type: number, signal?: AbortSignal, fresh = 0): Promise<TableRow[]> {
  const j = await get(`/v2/sports/soccer/${slug}/standings`, { season: String(year), seasontype: String(type) }, signal, { fresh });
  // Que no se cuele otra fase: se sumaría dos veces.
  const own = ((j.children ?? []) as Raw[]).filter((g) => g.standings?.season === year && g.standings?.seasonType === type);
  return parseStandings({ ...j, children: own, standings: undefined }).groups.flatMap((g) => g.rows);
}
export type Final = { winner: string; loser: string } | null;
/** Resultado de una final a partido único; null si no se jugó. */
export async function fetchFinal(slug: string, year: number, type: number, signal?: AbortSignal): Promise<Final> {
  const list = await get(`/leagues/${slug}/seasons/${year}/types/${type}/events`, {}, signal, { base: CORE, fresh: 3600_000 });
  const id = list.count === 1 && /events\/(\d+)/.exec(list.items?.[0]?.$ref ?? '')?.[1];
  if (!id) return null;
  const sides: Raw[] = (await get(`/leagues/${slug}/events/${id}`, {}, signal, { base: CORE, fresh: 10 * 60_000 })).competitions?.[0]?.competitors ?? [];
  const winner = sides.find((c) => c.winner === true), loser = sides.find((c) => c !== winner);
  return winner && loser ? { winner: String(winner.id), loser: String(loser.id) } : null;
}
export const fetchLeaders = async (slug: string, year?: number, signal?: AbortSignal) => {
  const j = await get(`/site/v2/sports/soccer/${slug}/statistics`, season(year), signal);
  return { goals: parseLeaders(j, 'goalsLeaders'), assists: parseLeaders(j, 'assistsLeaders') };
};

/** Liga principal de un equipo: la que más juega, sin contar copas. */
export function mainSlug(events: Raw[]): string {
  const count = new Map<string, number>();
  const pool = events.filter((e) => e.league && !e.league.isTournament);
  for (const e of pool.length ? pool : events) if (e.league?.slug) count.set(e.league.slug, (count.get(e.league.slug) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}
const byDate = (a: Match, b: Match) => a.date.localeCompare(b.date);
const schedule = (id: string, params: Record<string, string>, signal?: AbortSignal) =>
  get(`/site/v2/sports/soccer/all/teams/${id}/schedule`, params, signal);
const parseTeam = (t: Raw): TeamInfo => ({ id: String(t.id), name: t.shortDisplayName ?? t.displayName, logo: t.logo ?? t.logos?.[0]?.href, color: hex(t.color) });

export async function fetchTeam(id: string, year?: number, signal?: AbortSignal): Promise<Team> {
  let [past, next] = await Promise.all([
    schedule(id, season(year), signal), year ? { events: [] } : schedule(id, { fixture: 'true' }, signal)]);
  // Entre temporadas la lista llega vacía si no se pide el año.
  if (!year && !past.events?.length && past.season?.year) past = await schedule(id, season(past.season.year), signal);
  const events: Raw[] = [...(past.events ?? []), ...(next.events ?? [])];
  return {
    ...parseTeam(past.team), slug: mainSlug(events), year: past.season?.year,
    past: parseMatches(past.events).filter((m: Match) => m.phase === 'post').sort(byDate).reverse(),
    next: parseMatches(next.events).filter((m: Match) => m.phase !== 'post').sort(byDate),
  };
}
export const fetchNext = async (id: string, signal?: AbortSignal): Promise<Match | null> =>
  parseMatches((await schedule(id, { fixture: 'true' }, signal)).events).filter((m) => m.phase !== 'post').sort(byDate)[0] ?? null;

/** Nombre del país en español a partir del inglés que da la fuente. */
const UK: Record<string, string> = { England: 'Inglaterra', Scotland: 'Escocia', Wales: 'Gales', 'Northern Ireland': 'Irlanda del Norte', USA: 'Estados Unidos', 'Ivory Coast': 'Costa de Marfil', Türkiye: 'Turquía' };
let countries: Map<string, string> | undefined;
export function countryEs(name = ''): string {
  if (!countries) {
    const [en, es] = ['en', 'es'].map((l) => new Intl.DisplayNames(l, { type: 'region', fallback: 'none' }));
    const AZ = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    countries = new Map(AZ.flatMap((a) => AZ.map((b) => [en.of(a + b) ?? '', es.of(a + b) ?? ''] as const)));
  }
  return UK[name] ?? countries.get(name) ?? name;
}
const POSITION: Record<string, string> = { Goalkeeper: 'Arquero', Defender: 'Defensor', Midfielder: 'Mediocampista', Forward: 'Delantero' };
export function parseSquad(j: Raw): SquadPlayer[] {
  // En la fase final la fuente cuenta solo esos partidos: mejor sin números que con números engañosos.
  const partial = /\b(round|quarter|semi|final|play-?off)/i.test(j.season?.name ?? '');
  return ((j.athletes ?? []) as Raw[]).map((a) => ({
    id: String(a.id), name: a.displayName, jersey: a.jersey ?? '', age: a.age,
    position: POSITION[a.position?.name] ?? a.position?.displayName ?? '', country: countryEs(a.citizenship),
    stats: Object.fromEntries((partial ? [] : a.statistics?.splits?.categories ?? []).flatMap((c: Raw) => c.stats.map((s: Raw) => [s.name, s.value ?? 0]))),
  }));
}
export const fetchSquad = async (slug: string, id: string, year?: number, signal?: AbortSignal) =>
  parseSquad(await get(`/site/v2/sports/soccer/${slug}/teams/${id}/roster`, season(year), signal));

/** Puesto del equipo en cada temporada de su liga que tenga la fuente (hasta 25). */
export async function fetchHistory(slug: string, id: string, seasons: Standings['seasons'], signal?: AbortSignal): Promise<{ rows: SeasonResult[]; missing: number }> {
  let missing = 0;
  const all = await Promise.all(seasons.slice(1, 26).map(async (s) => {
    // Una temporada terminada no cambia: se pide una sola vez.
    const t = await fetchStandings(slug, s.year, signal, Infinity).catch(() => { missing++; return null; });
    const group = t?.groups.find((g) => g.rows.some((r) => r.id === id));
    const row = group?.rows.find((r) => r.id === id);
    return row?.played ? [{ year: s.year, label: s.label, group: group!.name, groups: t!.groups.length, row }] : [];
  }));
  if (missing && missing === all.length) throw new Error('No se pudo cargar ninguna temporada');
  return { rows: all.flat().sort((a, b) => a.year - b.year), missing };
}

/** Fecha del próximo partido de una liga, en los próximos tres meses. */
export async function fetchNextDate(slug: string, signal?: AbortSignal): Promise<string | null> {
  const compact = (d: string) => d.replaceAll('-', '');
  const today = dayKey(new Date());
  const list = await get(`/leagues/${slug}/events`, { dates: `${compact(today)}-${compact(addDays(today, 90))}`, limit: '1' }, signal, { base: CORE, fresh: 6 * 3600_000 });
  const id = /events\/(\d+)/.exec(list.items?.[0]?.$ref ?? '')?.[1];
  return id ? (await get(`/leagues/${slug}/events/${id}`, {}, signal, { base: CORE, fresh: 6 * 3600_000 })).date : null;
}

/** Solo notas (no videos) etiquetadas con el equipo: si la fuente no tiene, manda noticias generales de otros. */
export function parseNews(j: Raw, team: string, language: Article['language']): Article[] {
  return ((j.articles ?? []) as Raw[]).flatMap((a): Article[] => {
    const tags: Raw[] = a.categories ?? [], href: string = a.links?.web?.href ?? '';
    if (a.type === 'Media' || !a.headline || !a.published || !/^https:\/\/([\w-]+\.)*espn\.com(\.\w+)?\//.test(href) || !tags.some((c) => c.type === 'team' && String(c.teamId) === team)) return [];
    const text = a.description && a.description !== a.headline ? a.description : '';
    return [{ id: String(a.id), title: a.headline, text, date: a.published, href, language, athletes: tags.filter((c) => c.type === 'athlete').map((c) => String(c.athleteId)) }];
  }).sort((a, b) => b.date.localeCompare(a.date));
}
/** En noticias sí conviene `lang=es`: es otra redacción, con notas en español. */
export const fetchNews = async (team: string, language: Article['language'], signal?: AbortSignal) =>
  parseNews(await get('/site/v2/sports/soccer/all/news', { team, limit: '50', ...(language === 'es' && { lang: 'es', region: 'ar' }) }, signal, { fresh: 30 * 60_000 }), team, language);

export function parseSearch(j: Raw): Found {
  const items = ((j.items ?? []) as Raw[]).filter((i) => i.sport === 'soccer');
  const slug = (i: Raw) => String(i.defaultLeagueSlug ?? i.league ?? '').toLowerCase();
  return {
    teams: items.filter((i) => i.type === 'team').map((i) => ({ ...parseTeam(i), name: i.displayName, slug: slug(i) })),
    players: items.filter((i) => i.type === 'player').flatMap((i) => {
      const teams = (i.teamRelationships ?? []).map((t: Raw) => t.core).filter(Boolean);
      const team = teams.find((t: Raw) => !t.isNational) ?? teams[0];
      return team ? [{ id: String(i.id), name: i.displayName, team: { ...parseTeam(team), slug: slug(i) } }] : [];
    }),
  };
}
export const fetchSearch = async (text: string, signal?: AbortSignal) => {
  const [teams, players] = await Promise.all(['team', 'player'].map((type) =>
    get('/common/v3/search', { query: text, type, sport: 'soccer', limit: '12' }, signal).then(parseSearch)));
  return { teams: teams.teams, players: players.players };
};
