import { useQuery } from '@tanstack/react-query';
import { cups, FIRST, relegated, tablesQuery, titlesQuery, type Total, type Zone } from './argentina';
import { useKept } from './nav';
import { Crest, Head, State, Tabs, Zones } from './ui';

const Team = ({ t, rank, zone, note }: { t: Total; rank: number; zone?: Zone; note?: string }) => <>
  <td className={`rank${zone ? ` zone-${zone.kind}` : ''}`}><span title={zone?.text}>{rank}</span></td>
  <th scope="row" className="left"><a className="cell-team" href={`#/equipo/${t.id}`}><Crest side={t} size={22} /><span>{t.name}{note && <small>{note}</small>}</span></a></th>
</>;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export function ArgentinaTables({ year }: { year: number }) {
  const [view, setView] = useKept<'annual' | 'averages'>('argentina', 'annual');
  const { data, isError, refetch } = useQuery(tablesQuery(year));
  const titles = useQuery(titlesQuery(year));
  if (year < FIRST) return <State>La tabla anual y los promedios están desde {FIRST}. Elige otra temporada.</State>;
  if (!data) return isError ? <State onRetry={() => refetch()}>No se pudieron cargar las tablas.</State> : <p className="muted" role="status">Cargando…</p>;

  const down = relegated(data.table, data.averages);
  const zones = titles.data ? cups(data.table, titles.data) : new Map<string, Zone>();
  if (down.byTable) zones.set(down.byTable, { text: 'Descenso', kind: 'c', why: 'Descenso por la tabla anual' });
  if (down.byAverage && down.byTable) zones.set(down.byAverage, { text: 'Descenso', kind: 'c', why: 'Descenso por promedio' });
  const legend = new Map([...zones.values()].map((z) => [z.text, z.kind]));
  const averageZone: Zone = { text: 'Descenso', kind: 'c' };
  return (
    <section>
      <Tabs label="Tabla" value={view} onChange={setView} options={[['annual', 'Tabla anual'], ['averages', 'Promedios']]} />
      {view === 'annual' ? <>
        <Head title={`Tabla anual ${year}`} />
        <table><thead><tr><th scope="col" colSpan={2} className="left">Equipo</th><th scope="col">PJ</th><th scope="col" className="wide">G</th><th scope="col" className="wide">E</th><th scope="col" className="wide">P</th><th scope="col">DG</th><th scope="col">Pts</th></tr></thead>
          <tbody>{data.table.map((t, i) => (
            <tr key={t.id}><Team t={t} rank={i + 1} zone={zones.get(t.id)} note={zones.get(t.id)?.why} />
              <td>{t.played}</td><td className="wide">{t.wins}</td><td className="wide">{t.draws}</td><td className="wide">{t.losses}</td><td>{signed(t.scored - t.conceded)}</td><td><b>{t.points}</b></td></tr>))}</tbody></table>
        <Zones items={legend} />
        {titles.isError && <p className="muted">No se pudieron cargar los campeones: faltan los clasificados a las copas. <button type="button" className="link" onClick={() => titles.refetch()}>Reintentar</button></p>}
        <p className="muted">Suma el Apertura y el Clausura, sin los playoffs. Marca quiénes van a las copas de {year + 1} y quiénes descienden{year > FIRST && `, con las reglas de ${FIRST}`}.</p>
      </> : <>
        <Head title={`Promedios ${year}`} />
        <table><thead><tr><th scope="col" colSpan={2} className="left">Equipo</th>{data.window.map((y) => <th key={y} scope="col" className="wide">{y}</th>)}<th scope="col">Pts</th><th scope="col">PJ</th><th scope="col">Prom.</th></tr></thead>
          <tbody>{data.averages.map((t, i) => (
            <tr key={t.id}><Team t={t} rank={i + 1} zone={t.id === down.byAverage ? averageZone : undefined} />
              {t.years.map((p, k) => <td key={data.window[k]} className="wide">{p ?? '–'}</td>)}<td>{t.points}</td><td>{t.played}</td><td><b>{t.average === null ? '–' : t.average.toFixed(3).replace('.', ',')}</b></td></tr>))}</tbody></table>
        <Zones items={new Map([['Descenso', 'c']])} />
        <p className="muted">Puntos divididos por partidos de las últimas tres temporadas. Los que ascendieron cuentan desde que volvieron a primera. Baja el último{year > FIRST && `, con las reglas de ${FIRST}`}.</p>
      </>}
      <p className="muted">Si hay empate en puntos o promedio por un descenso, se juega un desempate.</p>
    </section>
  );
}
