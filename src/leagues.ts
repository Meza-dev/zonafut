import catalog from './catalog.json';

export type League = { id: string; slug: string; name: string; region: string; /** Número del logo en ESPN; solo en las que no son de un país. */ logo?: number };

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
const bySlug = new Map(all.map((l) => [l.slug, l]));
/** Las que se siguen al abrir la app por primera vez. */
export const START = ['arg.1', 'esp.1', 'bra.1', 'uefa.champions', 'conmebol.libertadores'].map((s) => bySlug.get(s)!);
/** Slider de populares: color de la tarjeta y número del logo en ESPN. */
export const POPULAR = ([
  ['uefa.champions', '#12206b', 2], ['conmebol.libertadores', '#8c1d3a', 58], ['eng.1', '#4a1259', 23],
  ['esp.1', '#b3202c', 15], ['arg.1', '#1f6a9c', 1], ['bra.1', '#0a6b3a', 85], ['ita.1', '#0b4f8a', 12],
  ['ger.1', '#26262c', 10], ['fra.1', '#23408f', 9], ['conmebol.sudamericana', '#0c5c66', 1208], ['uefa.europa', '#a04a08', 2310],
] as const).map(([slug, color, logo]) => ({ ...bySlug.get(slug)!, color, logo: `https://a.espncdn.com/i/leaguelogos/soccer/500-dark/${logo}.png` }));
export const leagueById = new Map(LEAGUES.map((l) => [l.id, l]));

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function searchLeagues(text: string): League[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return LEAGUES.filter((l) => words.every((w) => plain(`${l.name} ${l.region}`).includes(w)));
}

/** Primeras regiones de la lista; el resto va después, por orden alfabético. */
export const MAIN_REGIONS = ['Argentina', 'España', 'Brasil', 'Inglaterra', 'Italia', 'Alemania', 'Francia', 'Sudamérica', 'Europa', 'Mundo'];
export function groupByRegion(leagues: League[]): (readonly [string, League[]])[] {
  const rank = (r: string) => { const i = MAIN_REGIONS.indexOf(r); return i < 0 ? 99 : i; };
  const regions = [...new Set(leagues.map((l) => l.region))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'es'));
  return regions.map((r) => [r, leagues.filter((l) => l.region === r)] as const);
}
/** Código de bandera en ESPN; las regiones que no son un país no tienen. */
export const FLAGS: Record<string, string> = {
  Argentina: 'arg', España: 'esp', Brasil: 'bra', Inglaterra: 'eng', Italia: 'ita', Alemania: 'ger', Francia: 'fra',
  'Estados Unidos': 'usa', México: 'mex', 'Países Bajos': 'ned', Escocia: 'sco', Australia: 'aus', 'Arabia Saudita': 'ksa',
  Portugal: 'por', Turquía: 'tur', Canadá: 'can', Rusia: 'rus', Bélgica: 'bel', Austria: 'aut', Grecia: 'gre', China: 'chn',
  Japón: 'jpn', Suecia: 'swe', Dinamarca: 'den', Noruega: 'nor', Chile: 'chi', Uruguay: 'uru', Colombia: 'col', Perú: 'per',
  Paraguay: 'par', Ecuador: 'ecu', Venezuela: 'ven', Bolivia: 'bol', Honduras: 'hon', 'Costa Rica': 'crc', Guatemala: 'gua',
  'El Salvador': 'slv', India: 'ind', Sudáfrica: 'rsa',
};
