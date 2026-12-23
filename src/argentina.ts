// Tabla anual, promedios, copas y descensos de la Liga Profesional. No los da la fuente: se calculan
// sumando las fases regulares de cada año (los playoffs no cuentan). Reglas de la temporada 2026.
import { queryOptions } from '@tanstack/react-query';
import { fetchFinal, fetchStage, type Final, type TableRow } from './espn';

export const FIRST = 2026;
export type Total = { id: string; name: string; logo?: string; played: number; wins: number; draws: number; losses: number; points: number; scored: number; conceded: number };
export type Average = Total & { years: (number | null)[]; average: number | null };
export type Titles = { apertura: Final; clausura: Final; copa: Final; libertadores: Final; sudamericana: Final };
export type Zone = { text: string; kind: 'a' | 'b' | 'c'; why?: string };

const goals = (t: Total) => t.scored - t.conceded;
/** Suma los torneos de un año; desempata por diferencia de gol y goles a favor. */
export function annual(stages: TableRow[][]): Total[] {
  const sum = new Map<string, Total>();
  for (const { id, name, logo, ...r } of stages.flat()) {
    const t = sum.get(id) ?? { id, name, logo, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scored: 0, conceded: 0 };
    for (const k of ['played', 'wins', 'draws', 'losses', 'points', 'scored', 'conceded'] as const) t[k] += r[k];
    sum.set(id, t);
  }
  return [...sum.values()].sort((a, b) => b.points - a.points || goals(b) - goals(a) || b.scored - a.scored);
}
/** `years` va del más viejo al actual. Quien descendió y volvió arranca de cero: solo cuentan sus años seguidos en primera. */
export function averages(years: Total[][]): Average[] {
  return (years.at(-1) ?? []).map((now): Average => {
    const own = years.map((y) => y.find((t) => t.id === now.id));
    const from = own.findLastIndex((t) => !t) + 1;
    const counted = own.slice(from) as Total[];
    const add = (k: 'played' | 'points' | 'scored' | 'conceded') => counted.reduce((s, t) => s + t[k], 0);
    const played = add('played'), points = add('points');
    return { ...now, played, points, scored: add('scored'), conceded: add('conceded'), years: own.map((t, i) => (t && i >= from ? t.points : null)), average: played ? points / played : null };
  }).sort((a, b) => (b.average ?? -1) - (a.average ?? -1) || goals(b) - goals(a));
}

/** Bajan el último de los promedios y el último de la anual; si es el mismo, también el anteúltimo de la anual. */
export function relegated(table: Total[], list: Average[]): { byAverage?: string; byTable?: string } {
  const byAverage = list.findLast((t) => t.average !== null)?.id;
  return { byAverage, byTable: table.some((t) => t.played) ? table.findLast((t) => t.id !== byAverage)?.id : undefined };
}

const AFA_PLACES = 6, SUDAMERICANA_PLACES = 6;
/** Seis lugares argentinos en la Libertadores: tres por título y el resto por la anual. El campeón continental va aparte. */
export function cups(table: Total[], t: Titles): Map<string, Zone> {
  const zones = new Map<string, Zone>();
  const enter = (id: string | undefined, why: string) => {
    if (!id || zones.has(id)) return false;
    zones.set(id, { text: 'Libertadores', kind: 'a', why });
    return true;
  };
  enter(t.libertadores?.winner, 'Campeón de la Libertadores');
  enter(t.sudamericana?.winner, 'Campeón de la Sudamericana');
  // Un título sin definir reserva su lugar; uno de alguien ya clasificado lo libera para la anual.
  let taken = 0;
  if (!t.apertura || enter(t.apertura.winner, 'Campeón del Apertura')) taken++;
  if (!t.clausura || enter(t.clausura.winner, 'Campeón del Clausura')) taken++;
  if (!t.copa || enter(t.copa.winner, 'Campeón de la Copa Argentina') || enter(t.copa.loser, 'Finalista de la Copa Argentina')) taken++;
  if (!table.some((x) => x.played)) return zones;
  const rest = table.filter((x) => !zones.has(x.id)), n = AFA_PLACES - taken;
  rest.slice(0, n).forEach((x) => zones.set(x.id, { text: 'Libertadores', kind: 'a' }));
  rest.slice(n, n + SUDAMERICANA_PLACES).forEach((x) => zones.set(x.id, { text: 'Sudamericana', kind: 'b' }));
  return zones;
}

const MIN = 60_000;
/** Hasta 2024 el año eran la Copa de la Liga y la Liga; desde 2025, Apertura y Clausura. */
const stagesOf = (year: number): [string, number][] => (year < 2025 ? [['arg.copa_lpf', 1], ['arg.1', 1]] : [['arg.1', 1], ['arg.1', 6]]);
export const tablesQuery = (year: number) => queryOptions({
  queryKey: ['argentina', year], staleTime: 5 * MIN, enabled: year >= FIRST,
  queryFn: async ({ signal }) => {
    const window = [year - 2, year - 1, year];
    const years = await Promise.all(window.map(async (y) => annual(await Promise.all(stagesOf(y).map(async ([slug, type], i) => {
      const rows = await fetchStage(slug, y, type, signal, y < year ? Infinity : 0);
      // Solo el Clausura del año en curso puede no existir todavía; si falta otra cosa, la suma saldría mal.
      if (!rows.length && (y < year || i === 0)) throw new Error(`Falta la tabla de ${slug} ${y}`);
      return rows;
    })))));
    return { window, table: years[2], averages: averages(years) };
  } });
export const titlesQuery = (year: number) => queryOptions({
  queryKey: ['titles', year], staleTime: 30 * MIN, enabled: year >= FIRST,
  queryFn: async ({ signal }): Promise<Titles> => {
    const [apertura, clausura, copa, libertadores, sudamericana] = await Promise.all(
      ([['arg.1', 5], ['arg.1', 10], ['arg.copa', 6], ['conmebol.libertadores', 8], ['conmebol.sudamericana', 7]] as const).map(([slug, type]) => fetchFinal(slug, year, type, signal)));
    return { apertura, clausura, copa, libertadores, sudamericana };
  } });
