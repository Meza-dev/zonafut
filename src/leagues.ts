import catalog from './catalog.json';

export type League = { id: string; slug: string; name: string; region: string };

/** Principales, en el orden en que aparecen primero en la app. */
const FEATURED_SLUGS = [
  'uefa.champions', 'conmebol.libertadores', 'arg.1', 'esp.1', 'bra.1', 'eng.1', 'ita.1', 'ger.1', 'fra.1',
  'uefa.europa', 'conmebol.sudamericana', 'arg.copa', 'esp.copa_del_rey', 'bra.copa_do_brazil', 'eng.fa',
  'mex.1', 'col.1', 'chi.1', 'uru.1', 'per.1', 'ecu.1', 'par.1', 'bol.1', 'ven.1', 'por.1', 'ned.1', 'usa.1',
  'fifa.world', 'fifa.worldq.conmebol', 'conmebol.america', 'uefa.euro', 'uefa.nations', 'fifa.friendly',
];
const all: League[] = catalog;
export const FEATURED = FEATURED_SLUGS.map((s) => all.find((l) => l.slug === s)!);
export const LEAGUES: League[] = [...FEATURED, ...all.filter((l) => !FEATURED_SLUGS.includes(l.slug))];
export const leagueById = new Map(LEAGUES.map((l) => [l.id, l]));

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function searchLeagues(text: string): League[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return LEAGUES.filter((l) => words.every((w) => plain(`${l.name} ${l.region}`).includes(w)));
}

const WIDE = ['Mundo', 'Sudamérica', 'Europa', 'Norte y Centroamérica', 'África', 'Asia'];
export function groupByRegion(leagues: League[]): (readonly [string, League[]])[] {
  const regions = [...new Set(leagues.map((l) => l.region))].sort((a, b) =>
    (WIDE.includes(a) ? WIDE.indexOf(a) : 99) - (WIDE.includes(b) ? WIDE.indexOf(b) : 99) || a.localeCompare(b, 'es'));
  return regions.map((r) => [r, leagues.filter((l) => l.region === r)] as const);
}
