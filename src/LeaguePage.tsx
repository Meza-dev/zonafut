import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchLeaders, fetchStandings, type Leader } from './espn';
import { LEAGUES } from './leagues';
import { Crest, State, Tabs } from './ui';

export const Leagues = () => (
  <><h1>Ligas</h1><div className="list">{LEAGUES.map((l) => <a className="link-row" key={l.id} href={`#/liga/${l.slug}`}>{l.name}</a>)}</div></>
);

function Leaders({ rows, unit }: { rows: Leader[]; unit: string }) {
  if (!rows.length) return <State>La fuente no tiene estos datos para la temporada elegida.</State>;
  return (
    <div className="table-wrap"><table>
      <thead><tr><th scope="col">#</th><th scope="col" className="left">Jugador</th><th scope="col">PJ</th><th scope="col">{unit}</th></tr></thead>
      <tbody>{rows.map((r, i) => (
        <tr key={r.id}><td>{i + 1}</td><th scope="row" className="left">{r.name}<small>{r.team}</small></th><td>{r.matches ?? '–'}</td><td><strong>{r.value}</strong></td></tr>
      ))}</tbody>
    </table></div>
  );
}

export function LeaguePage({ slug }: { slug: string }) {
  const [year, setYear] = useState<number>();
  const [tab, setTab] = useState<'table' | 'goals' | 'assists'>('table');
  const table = useQuery({
    queryKey: ['standings', slug, year], queryFn: ({ signal }) => fetchStandings(slug, year, signal),
    staleTime: 5 * 60_000, placeholderData: (prev) => prev,
  });
  const leaders = useQuery({
    queryKey: ['leaders', slug, year], queryFn: ({ signal }) => fetchLeaders(slug, year, signal),
    staleTime: 30 * 60_000, enabled: tab !== 'table',
  });
  const active = tab === 'table' ? table : leaders;
  return (
    <>
      <p className="crumb"><a href="#/ligas">Ligas</a></p>
      <div className="title-row">
        <h1>{LEAGUES.find((l) => l.slug === slug)?.name ?? slug}</h1>
        {!!table.data?.seasons.length && (
          <label>Temporada <select value={year ?? table.data.seasons[0].year} onChange={(e) => setYear(Number(e.target.value))}>
            {table.data.seasons.map((s) => <option key={s.year} value={s.year}>{s.label}</option>)}
          </select></label>
        )}
      </div>
      <Tabs label="Datos de la liga" value={tab} onChange={setTab} options={[['table', 'Tabla'], ['goals', 'Goleadores'], ['assists', 'Asistencias']]} />
      {active.isPending ? <State>Cargando…</State>
        : active.isError && !active.data ? <State onRetry={() => active.refetch()}>No se pudieron cargar los datos.</State>
        : tab === 'goals' ? <Leaders rows={leaders.data!.goals} unit="Goles" />
        : tab === 'assists' ? <Leaders rows={leaders.data!.assists} unit="Asist." />
        : !table.data!.groups.length ? <State>Esta competición no tiene tabla para la temporada elegida.</State>
        : <div aria-busy={table.isPlaceholderData}>{table.data!.groups.map((g) => (
          <section className="group" key={g.name}>
            {table.data!.groups.length > 1 && <h2>{g.name}</h2>}
            <div className="table-wrap"><table>
              <thead><tr><th scope="col">#</th><th scope="col" className="left">Equipo</th><th scope="col">PJ</th><th scope="col" className="wide">G</th><th scope="col" className="wide">E</th><th scope="col" className="wide">P</th><th scope="col">DG</th><th scope="col">Pts</th></tr></thead>
              <tbody>{g.rows.map((r) => (
                <tr key={r.id} title={r.note}><td className={r.note ? 'has-note' : ''}>{r.rank}</td>
                  <th scope="row" className="left"><span className="cell-team"><Crest side={r} />{r.name}</span></th>
                  <td>{r.played}</td><td className="wide">{r.wins}</td><td className="wide">{r.draws}</td><td className="wide">{r.losses}</td><td>{r.diff}</td><td><strong>{r.points}</strong></td></tr>
              ))}</tbody>
            </table></div>
          </section>))}</div>}
    </>
  );
}
