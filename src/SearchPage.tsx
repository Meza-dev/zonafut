import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchSearch } from './espn';
import { LeagueRow } from './LeaguesPage';
import { LEAGUES, searchLeagues } from './leagues';
import { useKept, useTitle } from './nav';
import { togglePlayer, toggleTeam, useSettings } from './settings';
import { BackBar, Crest, Head, Icon, Star, State } from './ui';

export function SearchPage() {
  const { teams, players } = useSettings();
  const [text, setText] = useKept('text', '');
  const [query, setQuery] = useState(text.trim());
  useTitle('Buscar');
  useEffect(() => { const t = setTimeout(() => setQuery(text.trim()), 300); return () => clearTimeout(t); }, [text]);
  const ready = query.length > 1;
  const { data, isFetching, isError, refetch } = useQuery({ queryKey: ['search', query], queryFn: ({ signal }) => fetchSearch(query, signal), enabled: ready, staleTime: 3600_000 });
  const leagues = ready ? searchLeagues(query).slice(0, 6) : [];
  const place = (slug: string) => { const l = LEAGUES.find((x) => x.slug === slug); return l ? `${l.name}, ${l.region}` : ''; };
  return (
    <div className="page">
      <BackBar href="#/" text="Partidos" />
      <header className="title title--stack"><h1>Buscar</h1>
        <label className="search"><Icon name="find" size={20} /><input type="search" autoFocus={!text} aria-label="Buscar equipo, jugador o liga" placeholder="Equipo, jugador o liga" value={text} onChange={(e) => setText(e.target.value)} /></label></header>
      <div className="body">
        {!ready ? <p className="muted">Escribe al menos dos letras. Con la estrella lo agregas a Siguiendo.</p> : <>
          {leagues.length > 0 && <section><Head title="Ligas" /><ul className="items">{leagues.map((l) => <LeagueRow key={l.id} league={l} flag />)}</ul></section>}
          {!!data?.teams.length && <section><Head title="Equipos" /><ul className="items">{data.teams.map((t) => <li className="item" key={t.id}><a href={`#/equipo/${t.id}`}><Crest side={t} size={30} /><span>{t.name}<small>{place(t.slug)}</small></span></a>
            <Star on={teams.some((x) => x.id === t.id)} name={t.name} onClick={() => toggleTeam(t)} /></li>)}</ul></section>}
          {!!data?.players.length && <section><Head title="Jugadores" /><ul className="items">{data.players.map((p) => <li className="item" key={p.id}><a href={`#/jugador/${p.team.id}/${p.id}`}><Crest side={p.team} size={30} /><span>{p.name}<small>{p.team.name}</small></span></a>
            <Star on={players.some((x) => x.id === p.id)} name={p.name} onClick={() => togglePlayer(p)} /></li>)}</ul></section>}
          {isFetching && !data ? <p className="muted" role="status">Buscando…</p> : isError ? <State onRetry={() => refetch()}>No se pudo buscar equipos y jugadores.</State>
            : data && !data.teams.length && !data.players.length && !leagues.length && <State>No hay resultados para "{query}".</State>}
        </>}
      </div>
    </div>
  );
}
