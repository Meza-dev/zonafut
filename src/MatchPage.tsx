import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@tessera-system/tessera';
import { fetchDetail, type Lineup, type MatchEvent, type StatRow } from './espn';
import { useSettings } from './settings';
import { Crest, State, statusText, Tabs } from './ui';

const KIND: Record<MatchEvent['kind'], string> = { goal: 'Gol', yellow: 'Amarilla', red: 'Roja', sub: 'Cambio' };

function Stat({ s }: { s: StatRow }) {
  const total = s.home + s.away;
  const unit = s.percent ? '%' : '';
  return (
    <div className="stat">
      <span>{s.home}{unit}</span><span className="stat__label">{s.label}</span><span>{s.away}{unit}</span>
      <div className="stat__bar" aria-hidden="true">
        <i style={{ flexGrow: total ? s.home : 1 }} /><i style={{ flexGrow: total ? s.away : 1 }} />
      </div>
    </div>
  );
}

function Team({ name, lineup }: { name: string; lineup?: Lineup }) {
  if (!lineup) return null;
  const list = (starter: boolean) => (
    <ul>{lineup.players.filter((p) => p.starter === starter).map((p) => (
      <li key={p.id}><span className="num">{p.jersey}</span>{p.name}
        <small>{p.subbedIn ? 'entró' : p.subbedOut ? 'salió' : p.position}</small></li>
    ))}</ul>
  );
  return <section className="lineup"><h2>{name} {lineup.formation && <Badge>{lineup.formation}</Badge>}</h2>{list(true)}<h3>Suplentes</h3>{list(false)}</section>;
}

export function MatchPage({ id }: { id: string }) {
  const [tab, setTab] = useState<'events' | 'stats' | 'lineups'>('events');
  const { platforms } = useSettings();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['match', id],
    queryFn: ({ signal }) => fetchDetail(id, signal),
    refetchInterval: (q) => {
      const m = q.state.data?.match;
      return !m || m.phase === 'post' ? false : m.phase === 'in' ? 20_000 : 60_000;
    },
  });
  if (isPending) return <State>Cargando partido…</State>;
  if (!data) return <State onRetry={() => refetch()}>No se pudo cargar el partido.</State>;
  const { match: m } = data;
  const mine = platforms[m.leagueId];
  return (
    <>
      <p className="crumb"><a href="#/">Partidos</a> / {m.leagueName}</p>
      <header className="score">
        <div><Crest side={m.home} large /><h1>{m.home.name}</h1></div>
        <div className="score__mid">
          <strong>{m.played ? `${m.home.score} – ${m.away.score}` : 'vs'}</strong>
          <span className={m.phase === 'in' ? 'is-live' : ''}>{statusText(m)}</span>
          {m.played && m.home.shootout !== undefined && <span>Penales {m.home.shootout} – {m.away.shootout}</span>}
        </div>
        <div><Crest side={m.away} large /><h1>{m.away.name}</h1></div>
      </header>
      {isError && <p className="warn" role="status">Sin conexión con la fuente: el marcador puede estar atrasado.</p>}
      <dl className="facts">
        <div><dt>Fecha</dt><dd>{new Date(m.date).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })}</dd></div>
        {data.venue && <div><dt>Estadio</dt><dd>{data.venue}</dd></div>}
        <div><dt>Dónde verlo</dt><dd>{mine || <a href="#/ajustes">Definir plataforma</a>}{m.tvUS.length > 0 && <small> EE. UU.: {m.tvUS.join(', ')}</small>}</dd></div>
      </dl>
      <Tabs label="Detalle del partido" value={tab} onChange={setTab}
        options={[['events', 'Eventos'], ['stats', 'Estadísticas'], ['lineups', 'Alineaciones']]} />
      {tab === 'events' && (data.events.length
        ? <ol className="events">{[...data.events].reverse().map((e) => (
          <li key={e.id} className={e.kind === 'goal' ? 'is-goal' : ''}>
            <span className="num">{e.minute}</span>
            <div><strong>{KIND[e.kind]}{e.side ? ` · ${m[e.side].name}` : ''}</strong><p>{e.text}</p></div>
          </li>))}</ol>
        : <State>{m.phase === 'pre' ? 'Los eventos aparecerán cuando empiece el partido.' : 'La fuente no tiene eventos de este partido.'}</State>)}
      {tab === 'stats' && (data.stats.length
        ? <div className="stats"><div className="stats__legend"><span>{m.home.name}</span><span>{m.away.name}</span></div>{data.stats.map((s) => <Stat key={s.key} s={s} />)}</div>
        : <State>{m.phase === 'pre' ? 'Las estadísticas aparecerán cuando empiece el partido.' : 'La fuente no tiene estadísticas de este partido.'}</State>)}
      {tab === 'lineups' && (data.home || data.away
        ? <div className="lineups"><Team name={m.home.name} lineup={data.home} /><Team name={m.away.name} lineup={data.away} /></div>
        : <State>Todavía no hay alineaciones.</State>)}
    </>
  );
}
