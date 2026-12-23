import type { Match, Side, Standings } from './espn';

/**
 * Pronóstico: goles esperados de cada equipo según su ataque y su defensa en la liga, y Poisson.
 * PRIOR y HOME se ajustaron con 5.410 partidos de seis ligas (2023-2025): cuando el modelo
 * dijo 45 % pasó el 43 %, y cuando dijo 74 %, el 72 %. Acierta el resultado en el 49 %.
 */
export type Odds = [home: number, draw: number, away: number];
export type Rates = { home: number; away: number };
const PRIOR = 8, HOME = 1.15, FULL = 94;
// Supuesto sin calibrar: con uno menos se ataca menos y se recibe más.
const RED_OWN = 0.75, RED_RIVAL = 1.2;

export function rates(table: Standings, homeId: string, awayId: string, neutral = false): Rates | null {
  const rows = table.groups.flatMap((g) => g.rows);
  const home = rows.find((r) => r.id === homeId), away = rows.find((r) => r.id === awayId);
  if (!home?.played || !away?.played) return null;
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((t, r) => t + f(r), 0);
  const avg = (sum((r) => r.scored) + 39) / (sum((r) => r.played) + 30);
  const strength = (goals: number, played: number) => (goals + PRIOR * avg) / (played + PRIOR) / avg;
  const edge = neutral ? 1 : HOME;
  return {
    home: avg * edge * strength(home.scored, home.played) * strength(away.conceded, away.played),
    away: (avg / edge) * strength(away.scored, away.played) * strength(home.conceded, home.played),
  };
}

const poisson = (mean: number) => {
  const p = [Math.exp(-mean)];
  for (let k = 1; k < 13; k++) p.push((p[k - 1] * mean) / k);
  return p;
};
/** Probabilidades de ganar, empatar y perder con una ventaja inicial de `lead` goles. */
export function outcome(r: Rates, lead = 0): Odds {
  const h = poisson(r.home), a = poisson(r.away);
  const t: Odds = [0, 0, 0];
  h.forEach((x, i) => a.forEach((y, j) => { const d = i - j + lead; t[d > 0 ? 0 : d ? 2 : 1] += x * y; }));
  const total = t[0] + t[1] + t[2];
  return [t[0] / total, t[1] / total, t[2] / total];
}

export function liveOutcome(r: Rates, m: Pick<Match, 'minute'> & { home: Pick<Side, 'score' | 'reds'>; away: Pick<Side, 'score' | 'reds'> }): Odds {
  const left = Math.max(FULL - m.minute, 0.5) / FULL;
  const reds = (own: number, rival: number) => RED_OWN ** own * RED_RIVAL ** rival;
  return outcome({
    home: r.home * left * reds(m.home.reds, m.away.reds),
    away: r.away * left * reds(m.away.reds, m.home.reds),
  }, Number(m.home.score) - Number(m.away.score));
}

/** Enteros que suman 100. */
export function percents(o: Odds): Odds {
  const floor = o.map((x) => Math.floor(x * 100));
  const rest = o.map((x, i) => [x * 100 - floor[i], i]).sort((a, b) => b[0] - a[0]);
  const missing = 100 - floor.reduce((a, b) => a + b, 0);
  for (let k = 0; k < missing; k++) floor[rest[k][1]]++;
  return floor as Odds;
}
