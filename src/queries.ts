import { queryOptions, useQuery } from '@tanstack/react-query';
import { fetchDetail, fetchHistory, fetchSquad, fetchStandings, fetchTeam, type Match } from './espn';
import { liveOutcome, outcome, percents, rates, type Odds } from './forecast';
import { leagueById, LEAGUES } from './leagues';
import { useSettings } from './settings';

const MIN = 60_000;
export const standingsQuery = (slug: string, year?: number) => queryOptions({
  queryKey: ['standings', slug, year], queryFn: ({ signal }) => fetchStandings(slug, year, signal), staleTime: 5 * MIN, enabled: !!slug });
export const teamQuery = (id: string, year?: number) => queryOptions({
  queryKey: ['team', id, year], queryFn: ({ signal }) => fetchTeam(id, year, signal), staleTime: 5 * MIN });
export const squadQuery = (slug: string, id: string, year?: number) => queryOptions({
  queryKey: ['squad', slug, id, year], queryFn: ({ signal }) => fetchSquad(slug, id, year, signal), staleTime: 30 * MIN, enabled: !!slug });
export const historyQuery = (slug: string, id: string, seasons: { year: number; label: string }[]) => queryOptions({
  queryKey: ['history', slug, id], queryFn: ({ signal }) => fetchHistory(slug, id, seasons, signal),
  staleTime: (q) => (q.state.data?.missing ? 10 * MIN : Infinity), enabled: seasons.length > 1 });
/** Cada cuánto volver a preguntar: seguido si se juega, y si no, según lo que falte para empezar. */
export function pollEvery(matches: Match[], max: number, now = Date.now()): number {
  if (matches.some((m) => m.phase === 'in')) return MIN / 2;
  const waits = matches.filter((m) => m.phase === 'pre').map((m) => Date.parse(m.date) - now).filter((t) => t > -180 * MIN);
  return Math.min(max, Math.max(MIN, ...(waits.length ? [Math.min(...waits)] : [max])));
}
export const matchQuery = (id: string) => queryOptions({
  queryKey: ['match', id], queryFn: ({ signal }) => fetchDetail(id, signal), enabled: !!id,
  refetchInterval: (q) => {
    const m = q.state.data?.match;
    if (!m || m.phase === 'post') return false;
    // Las formaciones salen más o menos una hora antes.
    return m.phase === 'in' ? 20_000 : Date.parse(m.date) - Date.now() < 80 * MIN ? MIN : 10 * MIN;
  } });

export type Forecast = { before: Odds; now: Odds; rates: { home: number; away: number } };
/** Pronóstico con la tabla del torneo o, en copas nacionales, con la de primera división del país. */
export function useForecast(m?: Match): Forecast | null {
  const { forecasts } = useSettings();
  const slug = leagueById.get(m?.leagueId ?? '')?.slug ?? '';
  const first = `${slug.split('.')[0]}.1`;
  const wanted = forecasts && !!m && m.phase !== 'post' && m.period <= 2;
  const own = useQuery({ ...standingsQuery(slug), enabled: wanted && !!slug });
  const find = (t?: typeof own.data) => (t && m ? rates(t, m.home.id, m.away.id, m.neutral) : null);
  const mine = find(own.data);
  const national = first !== slug && LEAGUES.some((l) => l.slug === first);
  const top = useQuery({ ...standingsQuery(first), enabled: wanted && national && !own.isPending && !mine });
  const r = mine ?? (national ? find(top.data) : null);
  if (!wanted || !r) return null;
  const before = percents(outcome(r));
  return { before, now: m.phase === 'in' ? percents(liveOutcome(r, m)) : before, rates: r };
}
