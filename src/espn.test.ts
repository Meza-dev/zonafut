import { afterEach, expect, test, vi } from 'vitest';
import { FEATURED, LEAGUES, searchLeagues } from './leagues';
import { addDays, dayKey, fetchDay, fetchTeam, parseEvents, parseLeaders, parseMatch, parseSearch, parseSquad, parseStandings, parseStats } from './espn';
import { lines } from './lineup';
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
