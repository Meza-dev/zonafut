import type { Lineup, Player } from './espn';

/** De atrás hacia adelante. Los centrales van antes que los laterales para que en línea de tres queden atrás. */
function depth(position: string): number {
  if (position === 'G') return 0;
  if (/^(CD|SW)/.test(position)) return 1;
  if (/^(LB|RB|LWB|RWB)/.test(position)) return 1.1;
  if (/^DM/.test(position)) return 2;
  if (/^AM/.test(position)) return 4;
  if (/^(CF-|LF|RF)/.test(position)) return 5;
  return /^(F|CF|ST)/.test(position) ? 5.5 : 3;
}
const lateral = (p: string) => (/-L$/.test(p) ? -1 : /-R$/.test(p) ? 1 : /^L/.test(p) ? -2 : /^R/.test(p) ? 2 : 0);

/** Titulares por línea, con el arquero primero. Vacío si la formación no cuadra con once jugadores. */
export function lines(lineup: Lineup): Player[][] {
  const starters = lineup.players.filter((p) => p.starter).sort((a, b) => depth(a.position) - depth(b.position));
  const sizes = [1, ...(lineup.formation ?? '').split('-').map(Number)];
  if (starters.length !== 11 || sizes.reduce((a, b) => a + b, 0) !== 11) return [];
  let from = 0;
  return sizes.map((n) => starters.slice(from, (from += n)).sort((a, b) => lateral(a.position) - lateral(b.position)));
}
