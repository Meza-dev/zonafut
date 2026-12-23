import { queryOptions, useQuery } from '@tanstack/react-query';
import { fetchNews, type Article } from './espn';

const newsQuery = (team: string, language: 'es' | 'en') => queryOptions({
  queryKey: ['news', team, language], queryFn: ({ signal }) => fetchNews(team, language, signal), staleTime: 30 * 60_000 });

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');
/** Su nombre completo en el texto o, si la nota lo etiqueta, al menos una parte. La etiqueta sola no alcanza: a veces ni lo nombran. */
export function about(a: Article, id: string, name: string): boolean {
  const n = plain(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), text = plain(`${a.title}. ${a.text}`);
  const has = (words: string, end = '') => new RegExp(`(^|[^\\p{L}])${words}(?!\\p{L}${end})`, 'u').test(text);
  if (a.athletes.includes(id)) return n.split(' ').some((w) => w.length > 2 && has(w));
  // Con un solo nombre ("Pedro"), que no siga un apellido: sería otra persona.
  return has(n, n.includes(' ') ? '' : '| \\p{Lu}');
}
const DAY = 86_400_000;
/** Primero en español; las inglesas completan, salvo que sean de los mismos días (suelen ser la misma noticia). */
export function pick(es: Article[], en: Article[], max = 3): Article[] {
  const own = es.slice(0, max);
  const more = en.filter((e) => own.every((s) => Math.abs(Date.parse(s.date) - Date.parse(e.date)) > 1.5 * DAY));
  return [...own, ...more.slice(0, max - own.length)].sort((a, b) => b.date.localeCompare(a.date));
}

export type News = { items: Article[]; ofClub: boolean; isPending: boolean; isError: boolean; refetch: () => void };
/** Las tres últimas del club o, con `player`, las que hablan de él; si no hay, las de su club. */
export function useNews(team: string, player?: { id: string; name: string }): News {
  const only = (list: Article[] = []) => (player ? list.filter((a) => about(a, player.id, player.name)) : list);
  const es = useQuery(newsQuery(team, 'es'));
  const spanish = only(es.data);
  const wanted = !es.isPending && spanish.length < 3;
  const en = useQuery({ ...newsQuery(team, 'en'), enabled: wanted });
  const own = pick(spanish, only(en.data));
  const ofClub = !!player && !own.length;
  return {
    items: ofClub ? pick(es.data ?? [], en.data ?? []) : own, ofClub,
    isPending: es.isPending || (wanted && en.isPending), isError: es.isError && en.isError,
    refetch: () => { es.refetch(); if (wanted) en.refetch(); },
  };
}
