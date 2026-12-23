import { expect, test } from 'vitest';
import { annual, averages, cups, relegated, type Titles, type Total } from './argentina';

const t = (id: string, points: number, played = 32, scored = 0): Total => ({ id, name: id, points, played, wins: 0, draws: 0, losses: 0, scored, conceded: 0 });
const NONE: Titles = { apertura: null, clausura: null, copa: null, libertadores: null, sudamericana: null };
const final = (winner: string, loser = 'x') => ({ winner, loser });
const table = Array.from({ length: 16 }, (_, i) => t(`${i + 1}`, 60 - i));
const of = (z: ReturnType<typeof cups>, text: string) => [...z].filter(([, v]) => v.text === text).map(([id]) => id);

test('la anual suma los torneos y desempata por diferencia de gol', () => {
  const row = (id: string, points: number, scored: number) => ({ ...t(id, points, 16, scored), rank: 1, diff: '0' });
  const r = annual([[row('a', 20, 5), row('b', 10, 9)], [row('b', 20, 9), row('a', 10, 5)]]);
  expect(r.map((x) => [x.id, x.points, x.played, x.scored])).toEqual([['b', 30, 32, 18], ['a', 30, 32, 10]]);
});
test('promedios: el recién ascendido divide por lo suyo y el que volvió arranca de cero', () => {
  const r = averages([[t('a', 41, 41), t('c', 60, 41)], [t('a', 32)], [t('a', 32), t('b', 48), t('c', 16), t('d', 0, 0)]]);
  expect(r.map((x) => [x.id, x.average])).toEqual([['b', 1.5], ['a', 1], ['c', 0.5], ['d', null]]);
  expect(r[2].years).toEqual([null, null, 16]);
});
test('si el último es el mismo en las dos tablas, baja también el anteúltimo de la anual', () => {
  const now = [t('a', 50), t('b', 20), t('c', 10)];
  expect(relegated(now, averages([now]))).toEqual({ byAverage: 'c', byTable: 'b' });
  expect(relegated(now, averages([[t('a', 1), t('b', 1), t('c', 90)], now]))).toEqual({ byAverage: 'b', byTable: 'c' });
});
test('copas: los títulos por definir reservan su lugar', () => {
  const z = cups(table, NONE);
  expect(of(z, 'Libertadores')).toEqual(['1', '2', '3']);
  expect(of(z, 'Sudamericana')).toEqual(['4', '5', '6', '7', '8', '9']);
});
test('copas 2026: campeón continental aparte y la Copa Argentina pasa al finalista', () => {
  const z = cups(table, { apertura: final('10'), clausura: final('7'), copa: final('1', '14'), libertadores: final('99'), sudamericana: final('1') });
  expect(of(z, 'Libertadores').filter((id) => id !== '99').sort((a, b) => +a - +b)).toEqual(['1', '2', '3', '4', '7', '10', '14']);
  expect(of(z, 'Sudamericana')).toEqual(['5', '6', '8', '9', '11', '12']);
});
