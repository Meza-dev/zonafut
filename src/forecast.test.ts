import { expect, test } from 'vitest';
import type { Standings } from './espn';
import { liveOutcome, outcome, percents, rates } from './forecast';

const row = (id: string, scored: number, conceded: number, played = 10) => ({ id, name: id, rank: 1, played, wins: 0, draws: 0, losses: 0, diff: '0', points: 0, scored, conceded });
const table = (...rows: ReturnType<typeof row>[]): Standings => ({ groups: [{ name: '', rows }], seasons: [], year: 2026 });
const side = (score: string, reds = 0) => ({ score, reds });

test('las probabilidades suman uno y favorecen al mejor', () => {
  const o = outcome(rates(table(row('a', 25, 5), row('b', 8, 20)), 'a', 'b')!);
  expect(o[0] + o[1] + o[2]).toBeCloseTo(1);
  expect(o[0]).toBeGreaterThan(o[2]);
});
test('entre iguales pesa la localía, salvo en cancha neutral', () => {
  const t = table(row('a', 12, 12), row('b', 12, 12));
  const local = outcome(rates(t, 'a', 'b')!), neutral = outcome(rates(t, 'a', 'b', true)!);
  expect(local[0]).toBeGreaterThan(local[2]);
  expect(neutral[0]).toBeCloseTo(neutral[2]);
});
test('sin partidos jugados o sin el equipo en la tabla no hay pronóstico', () => {
  expect(rates(table(row('a', 1, 1), row('b', 0, 0, 0)), 'a', 'b')).toBeNull();
  expect(rates(table(row('a', 1, 1)), 'a', 'z')).toBeNull();
});
test('en vivo, una ventaja vale más cuanto menos queda, y una roja la achica', () => {
  const r = { home: 1.4, away: 1.2 };
  const at = (minute: number, reds = 0) => liveOutcome(r, { minute, home: side('1', reds), away: side('0') })[0];
  expect(at(80)).toBeGreaterThan(at(20));
  expect(at(94)).toBeGreaterThan(0.98);
  expect(at(20, 1)).toBeLessThan(at(20));
});
test('los porcentajes siempre suman 100', () => {
  for (const o of [[1 / 3, 1 / 3, 1 / 3], [0.005, 0.005, 0.99], [0.126, 0.157, 0.717]] as const)
    expect(percents([...o]).reduce((a, b) => a + b, 0)).toBe(100);
});
