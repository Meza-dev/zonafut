import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@tessera-system/tessera';
import { Row } from './Agenda';
import { dayKey, fetchLeaders, fetchMonth, fetchStandings, type Leader, type Match } from './espn';
import { FEATURED, groupByRegion, LEAGUES, searchLeagues } from './leagues';
import { useSettings } from './settings';
import { Crest, State, Tabs } from './ui';

export function Leagues() {
  const [text, setText] = useState('');
  const groups = text.trim()
    ? groupByRegion(searchLeagues(text))
    : [['Principales', FEATURED] as const, ...groupByRegion(LEAGUES)];
  return (
    <>
      <h1>Ligas y torneos</h1>
      <input type="text" className="search" aria-label="Buscar liga o país" placeholder="Buscar liga o país" value={text} onChange={(e) => setText(e.target.value)} />
      {!groups.length && <State>No hay ligas que coincidan con "{text}".</State>}
      {groups.map(([region, leagues]) => (
        <section className="group" key={region}><h2>{region}</h2>
          <div className="list">{leagues.map((l) => <a className="link-row" key={l.id} href={`#/liga/${l.slug}`}>{l.name}{region === 'Principales' && <small> {l.region}</small>}</a>)}</div>
        </section>))}
    </>
  );
}

const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  return dayKey(new Date(y, m - 1 + n, 1)).slice(0, 7);
};

function Fixtures({ slug }: { slug: string }) {
  const [month, setMonth] = useState(() => dayKey(new Date()).slice(0, 7));
  const { platforms } = useSettings();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['month', slug, month], queryFn: ({ signal }) => fetchMonth(slug, month, signal),
    refetchInterval: (q) => (q.state.data?.some((m) => m.phase === 'in') ? 30_000 : false),
  });
  const label = new Date(`${month}-15T12:00`).toLocaleDateString('es', { month: 'long', year: 'numeric' });
  // Primero lo que falta jugar; después los resultados, del más reciente al más antiguo.
  const pending = (data ?? []).filter((m) => m.phase !== 'post');
  const done = (data ?? []).filter((m) => m.phase === 'post').reverse();
  return (
    <>
      <div className="month">
        <Button variant="secondary" aria-label="Mes anterior" onClick={() => setMonth(shiftMonth(month, -1))}>←</Button>
        <strong aria-live="polite">{label}</strong>
        <Button variant="secondary" aria-label="Mes siguiente" onClick={() => setMonth(shiftMonth(month, 1))}>→</Button>
      </div>
      {isPending ? <State>Cargando partidos…</State>
        : isError && !data ? <State onRetry={() => refetch()}>No se pudieron cargar los partidos.</State>
        : !data.length ? <State>No hay partidos en {label}. Prueba con otro mes.</State>
        : [['Próximos', pending], ['Resultados', done]].map(([title, list]) => {
          const matches = list as Match[];
          const days = [...new Set(matches.map((m) => dayKey(new Date(m.date))))];
          return days.map((d, i) => (
            <section className="group" key={`${title}${d}`}>
              {i === 0 && <h2>{title as string}</h2>}
              <h3 className="day">{new Date(`${d}T12:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
              <div className="list">{matches.filter((m) => dayKey(new Date(m.date)) === d).map((m) => <Row key={m.id} m={m} platform={platforms[m.leagueId]} />)}</div>
            </section>));
        })}
    </>
  );
}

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
  const [tab, setTab] = useState<'fixtures' | 'table' | 'goals' | 'assists'>('fixtures');
  const table = useQuery({
    queryKey: ['standings', slug, year], queryFn: ({ signal }) => fetchStandings(slug, year, signal),
    staleTime: 5 * 60_000, placeholderData: (prev) => prev,
  });
  const leaders = useQuery({
    queryKey: ['leaders', slug, year], queryFn: ({ signal }) => fetchLeaders(slug, year, signal),
    staleTime: 30 * 60_000, enabled: tab === 'goals' || tab === 'assists',
  });
  const active = tab === 'table' ? table : leaders;
  return (
    <>
      <p className="crumb"><a href="#/ligas">Ligas</a></p>
      <div className="title-row">
        <h1>{LEAGUES.find((l) => l.slug === slug)?.name ?? slug}</h1>
        {tab !== 'fixtures' && !!table.data?.seasons.length && (
          <label>Temporada <select value={year ?? table.data.seasons[0].year} onChange={(e) => setYear(Number(e.target.value))}>
            {table.data.seasons.map((s) => <option key={s.year} value={s.year}>{s.label}</option>)}
          </select></label>
        )}
      </div>
      <Tabs label="Datos de la liga" value={tab} onChange={setTab} options={[['fixtures', 'Partidos'], ['table', 'Tabla'], ['goals', 'Goleadores'], ['assists', 'Asistencias']]} />
      {tab === 'fixtures' ? <Fixtures slug={slug} />
        : active.isPending ? <State>Cargando…</State>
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
