import type { Match } from './espn';
import { leagueById } from './leagues';

/** Peso de cada torneo y equipo, a criterio propio: la fuente no da ninguno. Lo que no está vale 0. */
const LEAGUES: [number, string][] = [
  [100, 'fifa.world'],
  [80, 'uefa.champions conmebol.america uefa.euro'],
  [70, 'conmebol.libertadores fifa.cwc fifa.worldq.conmebol'],
  [60, 'arg.1 esp.1 eng.1'],
  [50, 'ita.1 ger.1 uefa.europa conmebol.sudamericana uefa.nations esp.copa_del_rey esp.super_cup arg.copa'],
  [42, 'bra.1 fra.1 eng.fa eng.league_cup conmebol.recopa fifa.worldq.uefa bra.copa_do_brazil'],
  [30, 'por.1 ned.1 mex.1 usa.1 uru.1 uefa.europa.conf ita.coppa_italia ger.dfb_pokal fra.coupe_de_france fifa.friendly'],
  [20, 'col.1 chi.1 par.1 ecu.1 per.1 tur.1 sco.1 ksa.1 arg.2 eng.2 esp.2 club.friendly'],
];
const TEAMS: [number, string][] = [
  // Argentina, Brasil, España, Francia, Inglaterra, Alemania; Boca, River; Barcelona, Real Madrid, City, Liverpool, Bayern, PSG
  [25, '202 205 164 478 448 481 5 16 83 86 382 364 132 160'],
  // Italia, Portugal, Países Bajos, Uruguay, Colombia; Racing, Independiente, San Lorenzo; Atlético, Arsenal, United, Chelsea, Tottenham;
  // Inter, Milan, Juventus, Napoli, Roma; Dortmund, Leverkusen, Marsella; Flamengo, Palmeiras, Corinthians, São Paulo;
  // Benfica, Porto, Sporting, Ajax, Peñarol, Nacional, Inter Miami
  [15, '162 482 449 212 208 15 11 18 1068 359 360 363 367 110 103 111 114 104 124 131 176 819 2029 874 2026 1929 437 2250 139 2683 2684 20232'],
];
const table = (rows: [number, string][]) => new Map(rows.flatMap(([n, ids]) => ids.split(' ').map((id) => [id, n] as const)));
const leagues = table(LEAGUES), teams = table(TEAMS);

export const importance = (m: Match) =>
  (leagues.get(leagueById.get(m.leagueId)?.slug ?? '') ?? 0) + (teams.get(m.home.id) ?? 0) + (teams.get(m.away.id) ?? 0);

/** Los que van en el menú: en vivo o, si no hay, los próximos del día. Tus equipos primero. */
export function highlights(matches: Match[], mine: string[], max = 5): { live: boolean; matches: Match[] } {
  const now = matches.filter((m) => m.phase === 'in');
  const value = (m: Match) => importance(m) + (mine.includes(m.home.id) || mine.includes(m.away.id) ? 1000 : 0);
  const pool = now.length ? now : matches.filter((m) => m.phase === 'pre');
  return { live: now.length > 0, matches: [...pool].sort((a, b) => value(b) - value(a) || a.date.localeCompare(b.date)).slice(0, max) };
}
