import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchSearch, type SquadPlayer } from './espn';
import { LEAGUES } from './leagues';
import { squadQuery, standingsQuery, teamQuery } from './queries';
import { useKept, useTitle } from './nav';
import { NewsSection } from './NewsSection';
import { movePlayer, togglePlayer, useSettings } from './settings';
import { clubStyle } from './TeamPage';
import { BackBar, Head, Star, State } from './ui';

const n = (p: SquadPlayer, key: string) => p.stats[key] ?? 0;

export function PlayerPage({ team: teamId, id }: { team: string; id: string }) {
  const { players } = useSettings();
  const [year, setYear] = useKept<number | undefined>('year', undefined);
  const team = useQuery(teamQuery(teamId));
  const slug = team.data?.slug ?? '';
  const table = useQuery(standingsQuery(slug));
  const current = useQuery(squadQuery(slug, teamId));
  const chosen = useQuery({ ...squadQuery(slug, teamId, year), enabled: !!slug && year !== undefined });
  const retry = () => { team.refetch(); if (slug) current.refetch(); };
  const favorite = players.find((x) => x.id === id);
  const p = current.data?.find((x) => x.id === id);
  // Ya no está en este plantel: si lo sigues, se lo busca por nombre en su club actual.
  const moved = useQuery({ queryKey: ['search', favorite?.name], queryFn: ({ signal }) => fetchSearch(favorite!.name, signal), staleTime: 3600_000, enabled: !!favorite && current.isSuccess && !p });
  const now = moved.data?.players.find((x) => x.id === id && x.team.id !== teamId)?.team;
  const favoriteTeam = favorite?.team.id;
  useEffect(() => { if (p && team.data && favoriteTeam && favoriteTeam !== teamId) movePlayer(id, team.data); }, [p, team.data, favoriteTeam, teamId, id]);
  useTitle(p?.name ?? favorite?.name);
  const back = <BackBar href={`#/equipo/${teamId}`} text={team.data?.name ?? 'Equipo'}>{favorite && <Star on name={favorite.name} onClick={() => togglePlayer(favorite)} />}</BackBar>;
  if (team.isPending || (slug && current.isPending)) return <>{back}<State>Cargando jugador…</State></>;
  if (!team.data || current.isError) return <>{back}<State onRetry={retry}>No se pudo cargar el jugador.</State></>;
  const t = team.data;
  const league = LEAGUES.find((l) => l.slug === slug);
  if (!p) return <>{back}<State>{now ? <>{favorite?.name} ahora está en {now.name}. <a href={`#/jugador/${now.id}/${id}`}>Ver su ficha</a></> : <>La fuente no tiene su ficha en el plantel actual de <a href={`#/equipo/${teamId}`}>{t.name}</a>.</>}</State></>;
  const squad = year === undefined ? current : chosen;
  const s = squad.data?.find((x) => x.id === id);
  const keeper = p.position === 'Arquero';
  const shots = s ? n(s, 'totalShots') : 0, scored = s ? n(s, 'totalGoals') : 0;
  const sum = (x: SquadPlayer) => n(x, 'totalGoals') + n(x, 'goalAssists');
  const ranking = [...(squad.data ?? [])].filter((x) => sum(x)).sort((a, b) => sum(b) - sum(a));
  const compared = [...ranking.slice(0, 4), ...(s && sum(s) && !ranking.slice(0, 4).includes(s) ? [s] : [])];
  return (
    <div className="page">
      <div className="club club--player" style={clubStyle(t.color)}>
        <BackBar href={`#/equipo/${teamId}`} text={t.name}><Star on={!!favorite} name={p.name} onClick={() => togglePlayer({ id, name: p.name, team: t })} /></BackBar>
        <header><div><h1>{p.name}</h1><p>{[p.position, p.age && `${p.age} años`, p.country].filter(Boolean).join(', ')}</p></div><b aria-hidden="true">{p.jersey}</b></header>
      </div>
      <div className="body">
        <section><Head title={league?.name ?? 'Su liga'}>{!!table.data?.seasons.length && (
          <select aria-label="Temporada" value={year ?? ''} onChange={(e) => setYear(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">Actual</option>{table.data.seasons.filter((x) => x.year < (t.year ?? 9999)).slice(0, 15).map((x) => <option key={x.year} value={x.year}>{x.label}</option>)}</select>)}</Head>
          {squad.isPending ? <p className="muted">Cargando…</p> : s && !Object.keys(s.stats).length ? <p className="muted">La fuente no tiene sus números de toda la temporada. Prueba con otra.</p>
            : !s || !n(s, 'appearances') ? <p className="muted">Sin partidos con {t.name} en esta temporada.</p>
            : <div className="bigs bigs--3">{([['appearances', 'Partidos'], ...(keeper ? [['saves', 'Atajadas'], ['goalsConceded', 'Goles recibidos']] : [['totalGoals', 'Goles'], ['goalAssists', 'Asistencias']])] as [string, string][]).map(([key, label]) =>
              <div className="big" key={key}><b>{n(s, key)}</b><span>{label}</span></div>)}</div>}
        </section>
        <NewsSection team={t} player={p} />
        {s && !keeper && shots > 0 && <section><Head title="De remate a gol" />
          <p className="muted">{scored ? `Un gol cada ${(shots / scored).toLocaleString('es', { maximumFractionDigits: 1 })} remates.` : `${shots} remates y todavía ningún gol.`}</p>
          <div className="funnel">{([['Remates', shots], ['Al arco', n(s, 'shotsOnTarget')], ['Goles', scored]] as const).map(([label, v]) => <div key={label}><span>{label}</span><i aria-hidden="true"><u style={{ width: `${(v / shots) * 100}%` }} /></i><b>{v}</b></div>)}</div></section>}
        {compared.length > 0 && <section><Head title={`Goles y asistencias en ${t.name}`} />
          <ul className="compare">{compared.map((x) => <li key={x.id} className={x.id === id ? 'is-me' : ''}><span>{x.name}</span><span>{n(x, 'totalGoals')} + {n(x, 'goalAssists')}</span>
            <i aria-hidden="true"><u style={{ width: `${(n(x, 'totalGoals') / sum(compared[0])) * 100}%` }} /><u style={{ width: `${(n(x, 'goalAssists') / sum(compared[0])) * 100}%` }} /></i></li>)}</ul></section>}
      </div>
    </div>
  );
}
