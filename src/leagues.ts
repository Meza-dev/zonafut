export type League = { id: string; slug: string; name: string };
export const LEAGUES: League[] = [
  { id: '775', slug: 'uefa.champions', name: 'Champions League' },
  { id: '783', slug: 'conmebol.libertadores', name: 'Copa Libertadores' },
  { id: '700', slug: 'eng.1', name: 'Premier League' },
  { id: '740', slug: 'esp.1', name: 'LaLiga' },
  { id: '730', slug: 'ita.1', name: 'Serie A (Italia)' },
  { id: '720', slug: 'ger.1', name: 'Bundesliga' },
  { id: '710', slug: 'fra.1', name: 'Ligue 1' },
  { id: '776', slug: 'uefa.europa', name: 'Europa League' },
  { id: '5454', slug: 'conmebol.sudamericana', name: 'Copa Sudamericana' },
  { id: '745', slug: 'arg.1', name: 'Liga Profesional Argentina' },
  { id: '8107', slug: 'arg.copa', name: 'Copa Argentina' },
  { id: '630', slug: 'bra.1', name: 'Brasileirão' },
  { id: '760', slug: 'mex.1', name: 'Liga MX' },
  { id: '650', slug: 'col.1', name: 'Primera A Colombia' },
  { id: '640', slug: 'chi.1', name: 'Primera División Chile' },
  { id: '670', slug: 'per.1', name: 'Liga 1 Perú' },
  { id: '680', slug: 'uru.1', name: 'Liga Uruguaya' },
  { id: '660', slug: 'ecu.1', name: 'LigaPro Ecuador' },
  { id: '715', slug: 'por.1', name: 'Liga Portugal' },
  { id: '770', slug: 'usa.1', name: 'MLS' },
];
export const leagueById = new Map(LEAGUES.map((l) => [l.id, l]));
