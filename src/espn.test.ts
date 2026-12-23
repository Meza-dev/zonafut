import { afterEach, expect, test, vi } from 'vitest';
import { FEATURED, LEAGUES, searchLeagues } from './leagues';
import { addDays, dayKey, fetchDay, fetchMonth, fetchTeam, parseEvents, parseForm, parseLeaders, parseMatch, parseNews, parseSearch, parseShots, parseSquad, parseStandings, parseStats, type Article, type Match } from './espn';
import { about, pick } from './news';
import { lines } from './lineup';
import { pollEvery } from './queries';
import { place } from './ShotMap';
import { readSettings } from './settings';
import { zone } from './LeaguePage';

const event = (over: object = {}, type: object = {}) => ({
  id: '1', uid: 's:600~l:700~e:1', date: '2026-12-20T14:00Z',
  status: { type: { state: 'post', completed: true, shortDetail: 'FT', ...type } },
  competitions: [{
    competitors: [
      { homeAway: 'away', score: '1', team: { id: '2', shortDisplayName: 'Visita' } },
      { homeAway: 'home', score: '3', team: { id: '1', shortDisplayName: 'Local' } }],
    geoBroadcasts: [{ media: { shortName: 'X' } }, { media: { shortName: 'X' } }],
  }], ...over,
});
afterEach(() => vi.unstubAllGlobals());

test('asigna local y visita sin depender del orden', () => {
  const m = parseMatch(event());
  expect([m.home.name, m.home.score, m.away.name, m.away.score]).toEqual(['Local', '3', 'Visita', '1']);
  expect(m.leagueName).toBe('Premier League');
  expect(m.tvUS).toEqual(['X']);
});
test('un postergado no muestra marcador', () => {
  const m = parseMatch(event({}, { completed: false, shortDetail: 'Postergado' }));
  expect(m.played).toBe(false);
  expect(m.home.score).toBeUndefined();
});
test('clasifica eventos y descarta demoras', () => {
  const e = (id: number, type: string, scoringPlay = false) => ({ id, type: { type }, scoringPlay, team: { id: '2' }, clock: { displayValue: "9'" } });
  const r = parseEvents([e(1, 'goal---header', true), e(2, 'start-delay'), e(3, 'red-card'), e(4, 'substitution')], '1');
  expect(r.map((x) => x.kind)).toEqual(['goal', 'red', 'sub']);
  expect(r[0].side).toBe('away');
});
test('traduce estados y arma el texto de los eventos', () => {
  expect(parseMatch(event({}, { name: 'STATUS_FULL_TIME' })).status).toBe('Final');
  const p = (...n: string[]) => n.map((displayName) => ({ athlete: { displayName } }));
  const r = parseEvents([
    { id: 1, type: { type: 'goal' }, scoringPlay: true, participants: p('Ana', 'Bea') },
    { id: 2, type: { type: 'substitution' }, participants: p('Ana', 'Bea') }], '1');
  expect(r.map((x) => [x.name, x.note])).toEqual([['Ana', 'asistencia de Bea'], ['Ana', 'por Bea']]);
});
test('normaliza porcentajes', () => {
  const t = (homeAway: string, pos: string, pass: string) => ({ homeAway, statistics: [{ name: 'possessionPct', displayValue: pos }, { name: 'passPct', displayValue: pass }] });
  expect(parseStats([t('home', '66.2', '0.8'), t('away', '33.8', '0.7')]).map((s) => [s.home, s.away])).toEqual([[66, 34], [80, 70]]);
});
test('tabla ordenada por posición', () => {
  const row = (id: string, rank: number) => ({ team: { id, displayName: id }, stats: [{ name: 'rank', value: rank }, { name: 'points', value: 9 }] });
  const s = parseStandings({ children: [{ name: 'A', standings: { season: 2024, entries: [row('b', 2), row('a', 1)] } }], seasons: [{ year: 2024, seasonYears: '2024-25' }] });
  expect(s.groups[0].rows.map((r) => r.id)).toEqual(['a', 'b']);
  expect(s.seasons[0].label).toBe('2024-25');
});
test('sin goleadores devuelve lista vacía', () => expect(parseLeaders({}, 'goalsLeaders')).toEqual([]));
test('sumar días cruza el año', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'));
test('fetchDay pide días vecinos, quita duplicados y filtra por fecha local', async () => {
  const urls: string[] = [];
  vi.stubGlobal('fetch', async (u: string) => { urls.push(u); return { ok: true, json: async () => ({ events: [event(), event({ id: '9', date: '2026-12-25T14:00Z' })] }) }; });
  const r = await fetchDay(dayKey(new Date('2026-12-20T14:00Z')));
  expect(urls).toHaveLength(3);
  expect(r.map((m) => m.id)).toEqual(['1']);
});
test('catálogo: principales primero, sin repetidos y búsqueda sin tildes por país', () => {
  expect(new Set(LEAGUES.map((l) => l.id)).size).toBe(LEAGUES.length);
  expect(LEAGUES.slice(0, FEATURED.length)).toEqual(FEATURED);
  expect(searchLeagues('peru').map((l) => l.slug)).toContain('per.1');
  expect(searchLeagues('liga españa').map((l) => l.slug)).toContain('esp.1');
});
test('entre temporadas usa la última con tabla', () => {
  const s = parseStandings({ children: [{ name: 'A', standings: { season: 2026, entries: [] } }], seasons: [{ year: 2027 }, { year: 2026 }] });
  expect(s.seasons.map((x) => x.year)).toEqual([2026]);
});
test('si la lista del equipo llega vacía vuelve a pedirla con el año', async () => {
  const urls: string[] = [];
  vi.stubGlobal('fetch', async (u: string) => { urls.push(String(u)); return { ok: true, json: async () => ({ team: { id: '1', displayName: 'A' }, season: { year: 2026 }, events: String(u).includes('season=2026') ? [event()] : [] }) }; });
  await fetchTeam('1');
  expect(urls.filter((u) => u.includes('season=2026'))).toHaveLength(1);
});
test('no muestra números del plantel que solo cuentan la fase final', () => {
  const squad = (name: string) => parseSquad({ season: { name }, athletes: [{ id: 1, displayName: 'Ana', statistics: { splits: { categories: [{ stats: [{ name: 'totalGoals', value: 3 }] }] } } }] })[0].stats;
  expect(squad('2026-27 LALIGA')).toEqual({ totalGoals: 3 });
  expect(squad('Clausura - Final')).toEqual({});
});
test('la búsqueda descarta otros deportes', () => {
  expect(parseSearch({ items: [{ type: 'team', sport: 'soccer', id: 1, displayName: 'A', defaultLeagueSlug: 'ESP.1' }, { type: 'team', sport: 'basketball', id: 2, displayName: 'B' }] }).teams.map((t) => t.slug)).toEqual(['esp.1']);
});
test('una copia dañada vuelve a los valores iniciales', () => {
  const s = readSettings({ teams: 'x', onlyMine: 'sí', forecasts: false });
  expect([s.teams, s.onlyMine, s.forecasts]).toEqual([[], false, false]);
});
test('zonas de la tabla', () => {
  expect(zone('Champions League')?.kind).toBe('a');
  expect(zone('Relegation')?.text).toBe('Descenso');
  expect(zone()).toBeNull();
});
test('sin once titulares no dibuja la cancha', () => expect(lines({ formation: '4-3-3', players: [] })).toEqual([]));
test('la forma se calcula con el marcador, sin este partido ni los posteriores', () => {
  const g = (id: number, day: string, h: number, a: number, extra = {}) => ({ id, gameDate: `2026-12-${day}T20:00Z`, homeTeamId: '1', awayTeamId: '2', homeTeamScore: String(h), awayTeamScore: String(a), opponent: { displayName: 'R' }, gameResult: 'E', ...extra });
  const events = [g(3, '03', 1, 1, { homeShootoutScore: '4', awayShootoutScore: '2' }), g(1, '01', 2, 0), g(2, '02', 0, 1), g(9, '09', 5, 0), g(12, '12', 5, 0)];
  expect(parseForm([{ team: { id: '1' }, events }], '1', '9', '2026-12-10T20:00Z').map((x) => x.id + x.result)).toEqual(['1G', '2P', '3G']);
  expect(parseForm([{ team: { id: '2' }, events }], '2', '9', '2026-12-10T20:00Z')[0]).toMatchObject({ own: 0, other: 2, result: 'P' });
  expect(parseForm(undefined, '1', '9', '2026-12-10T20:00Z')).toEqual([]);
});
test('remates: descarta goles en contra, penales de la tanda y los que no tienen lugar', () => {
  const p = (type: string, over = {}) => ({ play: { id: type, type: { type }, team: { displayName: 'A' }, clock: { displayValue: "9'" }, period: { number: 1 }, fieldPositionX: 90, fieldPositionY: 30, ...over } });
  const r = parseShots([p('goal---header'), p('own-goal'), p('shot-blocked', { team: { displayName: 'B' } }), p('penalty---saved'), p('goal', { period: { number: 5 } }), p('shot-on-target', { fieldPositionX: undefined }), p('foul'), {}], 'A', 'B');
  expect(r.map((s) => [s.kind, s.side])).toEqual([['goal', 'home'], ['blocked', 'away'], ['target', 'home']]);
  expect(place({ x: 100, y: 0, side: 'home' })).toEqual([68, 0]);
  expect(place({ x: 100, y: 0, side: 'away' })).toEqual([0, 105]);
});
test('calcula la precisión con los pases', () => {
  const t = (homeAway: string) => ({ homeAway, statistics: [{ name: 'passPct', displayValue: '0.9' }, { name: 'accuratePasses', displayValue: '683' }, { name: 'totalPasses', displayValue: '736' }] });
  expect(parseStats([t('home'), t('away')]).find((s) => s.key === 'passPct')?.home).toBe(93);
});
test('un partido mal formado no rompe la lista', async () => {
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ events: [{ id: 'x' }, event()] }) }));
  expect((await fetchMonth('eng.1', '2026-12')).map((m) => m.id)).toEqual(['1']);
});
test('consulta seguido solo cuando hace falta', () => {
  const now = Date.parse('2026-12-20T12:00Z'), m = (phase: string, date: string) => ({ phase, date }) as Match;
  expect(pollEvery([m('in', '')], 300_000, now)).toBe(30_000);
  expect(pollEvery([m('pre', '2026-12-20T12:02Z')], 300_000, now)).toBe(120_000);
  expect(pollEvery([m('pre', '2026-12-20T11:50Z')], 300_000, now)).toBe(60_000);
  expect(pollEvery([m('pre', '2026-12-25T12:00Z'), m('post', '')], 300_000, now)).toBe(300_000);
  expect(pollEvery([], 300_000, now)).toBe(300_000);
});
test('noticias: solo notas del equipo, con enlace de ESPN', () => {
  const a = (id: number, over = {}) => ({ id, type: 'dStory', headline: `T${id}`, description: `T${id}`, published: `2026-12-0${id}T10:00Z`, links: { web: { href: 'https://www.espn.com.ar/x' } }, categories: [{ type: 'team', teamId: 83 }, { type: 'athlete', athleteId: 7 }], ...over });
  const r = parseNews({ articles: [a(1), a(2), a(3, { type: 'Media' }), a(4, { categories: [{ type: 'team', teamId: 5 }] }), a(5, { links: { web: { href: 'https://espn.com.evil.io/x' } } })] }, '83', 'es');
  expect(r.map((x) => x.id)).toEqual(['2', '1']);
  expect(r[0]).toMatchObject({ text: '', athletes: ['7'] });
});
const note = (title: string, over: Partial<Article> = {}): Article => ({ id: title, title, text: '', date: '2026-12-10T10:00Z', href: '', language: 'es', athletes: [], ...over });
test('reconoce al jugador por etiqueta o nombre completo, no a sus tocayos', () => {
  expect(about(note('Volvió García', { athletes: ['7'] }), '7', 'Joan García')).toBe(true);
  expect(about(note('Otra cosa', { athletes: ['7'] }), '7', 'Joan García')).toBe(false);
  expect(about(note('Gran gol de Joao Cancelo'), '1', 'João Cancelo')).toBe(true);
  expect(about(note('Volvió García'), '1', 'Joan García')).toBe(false);
  expect(about(note('Pedro Porro renovó'), '1', 'Pedro')).toBe(false);
  expect(about(note('Pedro y Dani, titulares'), '1', 'Pedro')).toBe(true);
});
test('el inglés solo completa lo que falta, sin repetir la misma noticia', () => {
  const en = [note('misma', { date: '2026-12-11T10:00Z', language: 'en' }), note('otra', { date: '2026-12-01T10:00Z', language: 'en' })];
  expect(pick([note('a')], en).map((x) => x.id)).toEqual(['a', 'otra']);
  expect(pick([note('a'), note('b'), note('c'), note('d')], en)).toHaveLength(3);
});
