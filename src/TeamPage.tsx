import { useQuery } from '@tanstack/react-query';
import { ink } from './colors';
import type { Match, SeasonResult, Side } from './espn';
import { LEAGUES } from './leagues';
import { historyQuery, squadQuery, standingsQuery, teamQuery, useForecast } from './queries';
import { useKept, useTitle } from './nav';
import { NewsSection } from './NewsSection';
import { toggleTeam, useSettings } from './settings';
import { BackBar, Crest, Head, kickoff, OddsLine, shortDate, Star, State } from './ui';

const Big = ({ value, label }: { value: string | number; label: string }) => <div className="big"><b>{value}</b><span>{label}</span></div>;
/** Franja con el color del club; el borde derecho lo oscurece para separar la estrella. */
export const clubStyle = (color = '#1259b0') => ({
  background: `linear-gradient(90deg, ${color} 0 82%, color-mix(in srgb, ${color} 72%, #000) 82% 100%)`, color: ink(color) });

export function NextMatch({ m }: { m: Match }) {
  const { hideScores } = useSettings();
  const odds = useForecast(m);
  const forecast = hideScores && m.played ? null : odds;
  const team = (s: Side) => <span><Crest side={s} size={28} />{s.name}</span>;
  return (
    <section><Head title={m.phase === 'in' ? 'Jugando ahora' : 'Próximo partido'}><small>{shortDate(m.date)}, {kickoff(m.date)}</small></Head>
      <a className="versus" href={`#/partido/${m.id}`}>{team(m.home)}{team(m.away)}</a>
      <small>{m.leagueName}</small>
      {forecast && <><div className="odds-bar" aria-hidden="true">{forecast.now.map((v, i) => <i key={i} style={{ flexGrow: v }} />)}</div>
        <OddsLine odds={forecast.now} home={m.home.name} away={m.away.name} /></>}
    </section>
  );
}

function History({ rows, league }: { rows: SeasonResult[]; league: string }) {
  if (!rows.length) return <p className="muted">La fuente no tiene temporadas anteriores.</p>;
  const single = rows.every((r) => r.groups === 1);
  const firsts = rows.filter((r) => r.row.rank === 1).length;
  const years = rows.at(-1)!.year - rows[0].year || 1;
  const worst = Math.max(...rows.map((r) => r.row.rank), 3);
  const x = (y: number) => 34 + ((y - rows[0].year) / years) * 316;
  const y = (rank: number) => 12 + ((rank - 1) / (worst - 1)) * 96;
  const path = rows.map((r, i) => `${i && rows[i - 1].year === r.year - 1 ? 'L' : 'M'}${x(r.year)} ${y(r.row.rank)}`).join('');
  return (
    <>
      {single && rows.length > 1 && (
        <figure><svg className="history" viewBox="0 0 358 134" role="img" aria-label={`Puesto en ${league} por temporada, de ${rows[0].label} a ${rows.at(-1)!.label}. Terminó primero ${firsts} veces.`}>
          {[1, Math.round((worst + 1) / 2), worst].map((r) => <g key={r}><path d={`M34 ${y(r)}H350`} /><text x="0" y={y(r) + 4}>{r}.º</text></g>)}
          <path className="history__line" d={path} />
          {rows.map((r) => <circle key={r.year} className={r.row.rank === 1 ? 'is-first' : ''} cx={x(r.year)} cy={y(r.row.rank)} r={r.row.rank === 1 ? 5 : 3} />)}
          <text x="34" y="130">{rows[0].label}</text><text x="350" y="130" textAnchor="end">{rows.at(-1)!.label}</text></svg></figure>)}
      <details className="more" open={!single}><summary>Temporada por temporada</summary>
        <table><thead><tr><th scope="col" className="left">Temporada</th><th scope="col">Puesto</th><th scope="col">PJ</th><th scope="col">DG</th><th scope="col">Pts</th></tr></thead>
          <tbody>{[...rows].reverse().map((r) => <tr key={r.year}><th scope="row" className="left">{r.label}{r.groups > 1 && <small>{r.group.replace(/^Group /, 'Grupo ')}</small>}</th><td>{r.row.rank}.º</td><td>{r.row.played}</td><td>{r.row.diff}</td><td><b>{r.row.points}</b></td></tr>)}</tbody></table></details>
    </>
  );
}

export function TeamPage({ id }: { id: string }) {
  const { teams, hideScores } = useSettings();
  const [year, setYear] = useKept<number | undefined>('year', undefined);
  const [allResults, setAllResults] = useKept('results', false);
  const [allSquad, setAllSquad] = useKept('squad', false);
  const team = useQuery(teamQuery(id));
  const slug = team.data?.slug ?? '';
  const table = useQuery(standingsQuery(slug));
  const seasons = table.data?.seasons ?? [];
  const history = useQuery(historyQuery(slug, id, seasons));
  const squad = useQuery(squadQuery(slug, id));
  const old = useQuery({ ...teamQuery(id, year), enabled: year !== undefined });
  useTitle(team.data?.name);
  const back = <BackBar href="#/ligas" text="Ligas" />;
  if (team.isPending) return <>{back}<State>Cargando equipo…</State></>;
  if (!team.data) return <>{back}<State onRetry={() => team.refetch()}>No se pudo cargar el equipo.</State></>;
  const t = team.data;
  const league = LEAGUES.find((l) => l.slug === slug);
  const row = table.data?.groups.flatMap((g) => g.rows).find((r) => r.id === id);
  const results = year === undefined ? t : old.data;
  const past = results?.past.filter((m) => m.played) ?? [];
  const past25 = history.data?.rows ?? [];
  const best = [...(squad.data ?? [])].sort((a, b) => (b.stats.totalGoals ?? 0) - (a.stats.totalGoals ?? 0) || (b.stats.goalAssists ?? 0) - (a.stats.goalAssists ?? 0));
  return (
    <div className="page">
      <div className="club" style={clubStyle(t.color)}>
        <BackBar href={league ? `#/liga/${slug}` : '#/ligas'} text={league?.name ?? 'Ligas'}><Star on={teams.some((x) => x.id === id)} name={t.name} onClick={() => toggleTeam(t)} /></BackBar>
        <header><Crest side={t} size={68} /><div><h1>{t.name}</h1>{row && <p>{row.rank}.º en {league ? <a href={`#/liga/${slug}`}>{league.name}</a> : 'su liga'}, {row.points} puntos</p>}</div></header>
      </div>
      <div className="body">
        {row && <section><div className="bigs"><Big value={row.wins} label="Ganados" /><Big value={row.draws} label="Empatados" /><Big value={row.losses} label="Perdidos" /><Big value={row.diff} label="Diferencia" /></div></section>}
        {t.next[0] && <NextMatch m={t.next[0]} />}
        <section><Head title={`Historia en ${league?.name ?? 'su liga'}`}>{!!past25.length && !history.data?.missing && past25.every((r) => r.groups === 1) && <small>{past25.filter((r) => r.row.rank === 1).length} veces primero desde {past25[0].year}</small>}</Head>
          {history.data ? <><History rows={past25} league={league?.name ?? 'su liga'} />
            {history.data.missing > 0 && <p className="muted">{history.data.missing === 1 ? 'No se pudo cargar 1 temporada.' : `No se pudieron cargar ${history.data.missing} temporadas.`} <button type="button" className="link" onClick={() => history.refetch()}>Reintentar</button></p>}</> : <p className="muted">{history.isError ? 'No se pudo cargar la historia.' : table.isSuccess && seasons.length < 2 ? 'La fuente no tiene temporadas anteriores.' : 'Cargando…'}</p>}</section>
        <section><Head title={year === undefined ? 'Últimos resultados' : 'Resultados'}>
          {seasons.length > 1 && <select aria-label="Temporada de los resultados" value={year ?? ''} onChange={(e) => { setYear(e.target.value ? Number(e.target.value) : undefined); setAllResults(false); }}>
            <option value="">Actual</option>{seasons.filter((s) => s.year < (t.year ?? 9999)).map((s) => <option key={s.year} value={s.year}>{s.label}</option>)}</select>}</Head>
          {!results ? <p className="muted">{old.isError ? 'No se pudo cargar esa temporada.' : 'Cargando…'}</p> : !past.length ? <p className="muted">Sin resultados en esta temporada.</p>
            : <div className="results">{past.slice(0, allResults ? undefined : 5).map((m) => {
              const home = m.home.id === id;
              const [own, rival] = home ? [m.home, m.away] : [m.away, m.home];
              const diff = Number(own.score) - Number(rival.score) || (own.shootout ?? 0) - (rival.shootout ?? 0);
              return (
                <a key={m.id} href={`#/partido/${m.id}`}><small>{shortDate(m.date, false)}</small><Crest side={rival} /><span>{rival.name} <small>{m.neutral ? 'neutral' : home ? 'local' : 'visita'}</small></span>
                  {hideScores ? <b>? – ?</b> : <><b>{own.score} – {rival.score}</b><small className={diff > 0 ? 'is-won' : ''}>{diff > 0 ? 'Ganó' : diff < 0 ? 'Perdió' : 'Empató'}</small></>}</a>);
            })}</div>}
          {past.length > 5 && !allResults && <button type="button" className="link" onClick={() => setAllResults(true)}>Ver los {past.length} partidos</button>}</section>
        <section><Head title="Plantel">{best.length > 5 && !allSquad && <button type="button" className="link" onClick={() => setAllSquad(true)}>Ver los {best.length}</button>}</Head>
          {!best.length ? <p className="muted">{squad.isPending && slug ? 'Cargando…' : 'La fuente no tiene el plantel.'}</p>
            : <table><thead><tr><th scope="col" className="left">Jugador</th><th scope="col">Goles</th><th scope="col">Asist.</th></tr></thead>
              <tbody>{best.slice(0, allSquad ? undefined : 5).map((p) => <tr key={p.id}><th scope="row" className="left"><a href={`#/jugador/${id}/${p.id}`}>{p.name}<small>{p.position}</small></a></th><td><b>{p.stats.totalGoals ?? '–'}</b></td><td>{p.stats.goalAssists ?? '–'}</td></tr>)}</tbody></table>}</section>
        <NewsSection team={t} />
      </div>
    </div>
  );
}
