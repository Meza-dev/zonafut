import { expect, test } from 'vitest';
import type { Match } from './espn';
import { highlights } from './importance';
import { LEAGUES } from './leagues';

const id = (slug: string) => LEAGUES.find((l) => l.slug === slug)!.id;
const m = (name: string, slug: string, home: string, away: string, phase = 'in') =>
  ({ id: name, leagueId: id(slug), home: { id: home }, away: { id: away }, phase, date: '2026-12-23T20:00Z' }) as Match;
const names = (r: { matches: Match[] }) => r.matches.map((x) => x.id);

const list = [m('bolivia', 'bol.1', '1', '2'), m('getafe', 'esp.1', '2922', '96'), m('boca-river', 'arg.1', '5', '16'), m('clasico', 'esp.1', '83', '86'), m('champions', 'uefa.champions', '9998', '9999'), m('chile', 'chi.1', '1', '2')];
test('ordena por torneo y equipos, y muestra cinco', () => {
  expect(names(highlights(list, []))).toEqual(['boca-river', 'clasico', 'champions', 'getafe', 'chile']);
});
test('tus equipos van primero', () => expect(names(highlights(list, ['2922']))[0]).toBe('getafe'));
test('sin nada en vivo, los próximos', () => {
  expect(highlights([m('fin', 'arg.1', '5', '16', 'post'), m('luego', 'chi.1', '1', '2', 'pre')], [])).toMatchObject({ live: false, matches: [{ id: 'luego' }] });
});
