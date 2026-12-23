import { useQueries } from '@tanstack/react-query';
import { fetchNext, type Match } from './espn';
import { pollEvery, squadQuery, teamQuery, useForecast } from './queries';
import { useTitle } from './nav';
import { togglePlayer, toggleTeam, useSettings } from './settings';
import { Crest, Head, kickoff, OddsLine, Scoreboard, shortDate, Star, State } from './ui';

function NextHero({ m }: { m: Match }) {
  const { hideScores } = useSettings();
  const forecast = useForecast(m);
  return <a className="hero" href={`#/partido/${m.id}`}><span className="hero__top"><span>{m.phase === 'in' ? 'Tu equipo, ahora' : 'Lo próximo de tus equipos'}</span><span>{m.leagueName}</span></span>
    <Scoreboard m={m} hidden={hideScores} />{forecast && !(hideScores && m.played) && <OddsLine odds={forecast.now} home={m.home.name} away={m.away.name} />}</a>;
}

export function FollowingPage() {
  useTitle('Siguiendo');
  const { teams, players } = useSettings();
  const next = useQueries({ queries: teams.map((t) => ({ queryKey: ['next-team', t.id], queryFn: ({ signal }: { signal: AbortSignal }) => fetchNext(t.id, signal), staleTime: 60_000,
    refetchInterval: (q: { state: { data?: Match | null } }) => pollEvery(q.state.data ? [q.state.data] : [], 30 * 60_000) })) });
  const info = useQueries({ queries: players.map((p) => teamQuery(p.team.id)) });
  const squads = useQueries({ queries: players.map((p, i) => squadQuery(info[i]?.data?.slug ?? '', p.team.id)) });
  const first = next.flatMap((q) => q.data ?? []).sort((a, b) => a.date.localeCompare(b.date))[0];
  const add = (text: string) => <a className="link" href="#/buscar">{text}</a>;
  return (
    <div className="page">
      <header className="title"><h1>Siguiendo</h1></header>
      {first && <NextHero m={first} />}
      <div className="body">
        {!teams.length && !players.length && <State>Todavía no sigues a nadie. Busca un equipo o un jugador y toca la estrella. <a href="#/buscar">Buscar</a></State>}
        {teams.length > 0 && <section><Head title="Equipos">{add('Agregar equipo')}</Head><ul className="items">{teams.map((t, i) => {
          const m = next[i].data;
          const home = m?.home.id === t.id;
          return <li className="item" key={t.id}><a href={`#/equipo/${t.id}`}><Crest side={t} size={30} /><span><b>{t.name}</b>
            <small>{m ? <>{m.phase === 'in' ? 'Jugando ahora' : `${shortDate(m.date)}, ${kickoff(m.date)}`}<br />{home ? m.away.name : m.home.name}, {m.neutral ? 'neutral' : home ? 'local' : 'visita'}</> : next[i].isPending ? 'Cargando…' : next[i].isError ? 'No se pudo cargar' : 'Sin partidos programados'}</small></span></a>
            <Star on name={t.name} onClick={() => toggleTeam(t)} /></li>; })}</ul></section>}
        {players.length > 0 && <section><Head title="Jugadores">{add('Agregar jugador')}</Head>
          <table><thead><tr><th scope="col" className="left">Esta temporada, en su liga</th><th scope="col">Goles</th><th scope="col">Asist.</th><th><span className="sr">Seguir</span></th></tr></thead>
            <tbody>{players.map((p, i) => { const s = squads[i].data?.find((x) => x.id === p.id)?.stats; return (
              <tr key={p.id}><th scope="row" className="left"><a className="cell-team" href={`#/jugador/${p.team.id}/${p.id}`}><Crest side={p.team} /><span>{p.name}<small>{p.team.name}</small></span></a></th>
                <td><b>{s?.totalGoals ?? '–'}</b></td><td>{s?.goalAssists ?? '–'}</td><td><Star on name={p.name} onClick={() => togglePlayer(p)} /></td></tr>); })}</tbody></table></section>}
      </div>
    </div>
  );
}
