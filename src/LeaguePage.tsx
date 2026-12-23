import { useQuery } from '@tanstack/react-query';
import { Button } from '@tessera-system/tessera';
import { ArgentinaTables } from './ArgentinaTables';
import { dayKey, fetchLeaders, fetchMonth, type Leader, type Match, type Standings } from './espn';
import { LEAGUES } from './leagues';
import { useKept, useTitle } from './nav';
import { pollEvery, standingsQuery } from './queries';
import { toggleLeague, useSettings } from './settings';
import { BackBar, Crest, Head, Row, Star, State, Tabs, Zones } from './ui';

const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  return dayKey(new Date(y, m - 1 + n, 1)).slice(0, 7);
};

function Fixtures({ slug }: { slug: string }) {
  const [month, setMonth] = useKept('month', () => dayKey(new Date()).slice(0, 7));
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['month', slug, month], queryFn: ({ signal }) => fetchMonth(slug, month, signal),
    refetchInterval: (q) => pollEvery(q.state.data ?? [], 30 * 60_000),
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
        : ([['Próximos', pending], ['Resultados', done]] as [string, Match[]][]).filter(([, l]) => l.length).map(([title, matches]) => (
          <section key={title}><Head title={title} />
            {[...new Set(matches.map((m) => dayKey(new Date(m.date))))].map((d) => (
              <div key={d}><h3 className="day">{new Date(`${d}T12:00`).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
                {matches.filter((m) => dayKey(new Date(m.date)) === d).map((m) => <Row key={m.id} m={m} />)}</div>))}
          </section>))}
    </>
  );
}

function Leaders({ rows }: { rows: Leader[] }) {
  if (!rows.length) return <p className="muted">La fuente no tiene estos datos para la temporada elegida.</p>;
  return (
    <ol className="leaders">{rows.map((r) => (
      <li key={r.id}><a href={r.teamId ? `#/jugador/${r.teamId}/${r.id}` : undefined}>
        <Crest side={{ name: r.team, logo: r.logo }} /><span>{r.name} <small>{r.team}</small></span><b>{r.value}</b>
        <i aria-hidden="true"><u style={{ width: `${(r.value / rows[0].value) * 100}%` }} /></i></a></li>))}</ol>
  );
}

const NOTES: [RegExp, string, 'a' | 'b' | 'c' | 'd'][] = [
  [/relegation play|playout/i, 'Promoción por no descender', 'c'], [/relegat/i, 'Descenso', 'c'],
  [/champions league.*(qualif|play)/i, 'Previa de Champions', 'a'], [/champions league/i, 'Champions', 'a'],
  [/europa/i, 'Europa League', 'b'], [/conference/i, 'Conference League', 'd'],
  [/libertadores.*(qualif|play)/i, 'Previa de Libertadores', 'a'], [/libertadores/i, 'Libertadores', 'a'], [/sudamericana/i, 'Sudamericana', 'b'],
  [/promotion.*play/i, 'Reducido por el ascenso', 'b'], [/promot/i, 'Ascenso', 'a'],
  [/round of 16|knockout|advance|play-?offs?|quarter|final/i, 'Fase final', 'a'],
];
export function zone(note?: string): { text: string; kind: 'a' | 'b' | 'c' | 'd' } | null {
  if (!note) return null;
  const hit = NOTES.find(([re]) => re.test(note));
  return hit ? { text: hit[1], kind: hit[2] } : { text: note, kind: 'b' };
}

function Tables({ data }: { data: Standings }) {
  if (!data.groups.length) return <section><Head title="Tabla" /><p className="muted">Esta competición no tiene tabla para la temporada elegida.</p></section>;
  const zones = new Map(data.groups.flatMap((g) => g.rows).map((r) => zone(r.note)).filter((z) => !!z).map((z) => [z.text, z.kind]));
  return (
    <section><Head title="Tabla" />
      {data.groups.map((g) => (
        <div key={g.name}>{data.groups.length > 1 && <h3 className="day">{g.name.replace(/^Group /, 'Grupo ')}</h3>}
          <table><thead><tr><th scope="col" colSpan={2} className="left">Equipo</th><th scope="col">PJ</th><th scope="col" className="wide">G</th><th scope="col" className="wide">E</th><th scope="col" className="wide">P</th><th scope="col">DG</th><th scope="col">Pts</th></tr></thead>
            <tbody>{g.rows.map((r) => { const z = zone(r.note); return (
              <tr key={r.id}><td className={`rank${z ? ` zone-${z.kind}` : ''}`}><span title={z?.text}>{r.rank}</span></td>
                <th scope="row" className="left"><a className="cell-team" href={`#/equipo/${r.id}`}><Crest side={r} size={22} />{r.name}</a></th>
                <td>{r.played}</td><td className="wide">{r.wins}</td><td className="wide">{r.draws}</td><td className="wide">{r.losses}</td><td>{r.diff}</td><td><b>{r.points}</b></td></tr>); })}</tbody></table>
        </div>))}
      <Zones items={zones} />
    </section>
  );
}

export function LeaguePage({ slug }: { slug: string }) {
  const [year, setYear] = useKept<number | undefined>('year', undefined);
  const [tab, setTab] = useKept<'summary' | 'fixtures' | 'tables' | 'leaders'>('tab', 'summary');
  const { followed } = useSettings();
  const league = LEAGUES.find((l) => l.slug === slug);
  useTitle(league?.name);
  const table = useQuery({ ...standingsQuery(slug, year), placeholderData: (prev) => prev });
  const leaders = useQuery({
    queryKey: ['leaders', slug, year], queryFn: ({ signal }) => fetchLeaders(slug, year, signal),
    staleTime: 30 * 60_000, enabled: tab === 'summary' || tab === 'leaders', placeholderData: (prev) => prev,
  });
  const top = leaders.data;
  const loading = <p className="muted" role="status">Cargando…</p>;
  const failed = (retry: () => void) => <State onRetry={retry}>No se pudieron cargar los datos.</State>;
  return (
    <div className="page">
      <BackBar href="#/ligas" text="Ligas">{league && <Star on={followed.includes(league.id)} name={league.name} onClick={() => toggleLeague(league.id)} />}</BackBar>
      <header className="title"><div><h1>{league?.name ?? slug}</h1><p>{league?.region}</p></div>
        {tab !== 'fixtures' && !!table.data?.seasons.length && (
          <select aria-label="Temporada" value={year ?? table.data.seasons[0].year} onChange={(e) => setYear(Number(e.target.value))}>
            {table.data.seasons.map((s) => <option key={s.year} value={s.year}>{s.label}</option>)}
          </select>)}
      </header>
      <Tabs label="Datos de la liga" value={tab} onChange={setTab} options={[['summary', 'Resumen'], ['fixtures', 'Partidos'], ...(slug === 'arg.1' ? [['tables', 'Tablas'] as ['tables', string]] : []), ['leaders', 'Goleadores']]} />
      <div className="body" aria-busy={tab !== 'fixtures' && (table.isPlaceholderData || leaders.isPlaceholderData)}>
        {tab === 'fixtures' && <Fixtures slug={slug} />}
        {tab === 'summary' && <>
          <section><Head title="Goleadores">{!!top?.goals.length && <button type="button" className="link" onClick={() => setTab('leaders')}>Ver todos</button>}</Head>
            {top ? <Leaders rows={top.goals.slice(0, 5)} /> : leaders.isError ? failed(() => leaders.refetch()) : loading}</section>
          {table.data ? <Tables data={table.data} /> : table.isError ? failed(() => table.refetch()) : loading}
        </>}
        {tab === 'tables' && (table.data ? <ArgentinaTables year={year ?? table.data.year} /> : table.isError ? failed(() => table.refetch()) : loading)}
        {tab === 'leaders' && (top ? <><section><Head title="Goles" /><Leaders rows={top.goals} /></section><section><Head title="Asistencias" /><Leaders rows={top.assists} /></section></>
          : leaders.isError ? failed(() => leaders.refetch()) : loading)}
      </div>
    </div>
  );
}
