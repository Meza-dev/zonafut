import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@tessera-system/tessera';
import { ink, pair } from './colors';
import type { Lineup, Match, MatchDetail, MatchEvent, Player, StatRow } from './espn';
import { lines } from './lineup';
import { matchQuery, useForecast, type Forecast } from './queries';
import { updateSettings, useSettings } from './settings';
import { BackBar, Crest, Head, Icon, kickoff, OddsLine, Scoreboard, shortDate, State, Tabs } from './ui';

export function StatBars({ rows, m }: { rows: StatRow[]; m: Match }) {
  const [home, away] = pair(m.home, m.away);
  return (
    <div className="stats">{rows.map((s) => {
      const total = s.home + s.away || 1;
      const unit = s.percent ? ' %' : '';
      return (
        <div className="stat" key={s.key}>
          <b>{s.home}{unit}</b><span>{s.label}</span><b>{s.away}{unit}</b>
          <div className="stat__bar" aria-hidden="true">
            <i><u style={{ width: `${(s.home / total) * 100}%`, background: home }} /></i>
            <i><u style={{ width: `${(s.away / total) * 100}%`, background: away }} /></i>
          </div>
        </div>
      );
    })}</div>
  );
}

const goals = (n: number) => n.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export function explain({ match: m, stats }: MatchDetail, f: Forecast): string {
  const favorite = f.before[0] >= f.before[2] ? 0 : 2;
  const [name, other] = favorite ? [m.away.name, m.home.name] : [m.home.name, m.away.name];
  const close = Math.abs(f.before[0] - f.before[2]) < 5;
  const expected = `Por cómo atacan y defienden esta temporada, se esperan ${goals(f.rates.home)} goles de ${m.home.name} y ${goals(f.rates.away)} de ${m.away.name}.`;
  if (m.phase === 'pre') return close
    ? `Partido muy parejo: ${m.home.name} ${f.before[0]} % y ${m.away.name} ${f.before[2]} %. ${expected}`
    : `El favorito es ${name}, con ${f.before[favorite]} %. ${expected}`;
  const lead = Number(m.home.score) - Number(m.away.score);
  const left = Math.max(90 - m.minute, 0);
  const time = left ? `quedan ${left} minutos` : 'se juega el tiempo agregado';
  const parts = [lead
    ? `${lead > 0 ? m.home.name : m.away.name} gana por ${Math.abs(lead) === 1 ? 'uno' : Math.abs(lead)} y ${time}.`
    : `Empatan y ${time}.`,
  close ? 'Antes de empezar estaba muy parejo.' : `Antes de empezar el favorito era ${name}, con ${f.before[favorite]} % contra ${f.before[favorite ? 0 : 2]} % de ${other}.`];
  for (const s of [m.home, m.away]) if (s.reds) parts.push(`${s.name} juega con ${s.reds === 1 ? 'uno' : s.reds} menos.`);
  const shots = stats.find((s) => s.key === 'shotsOnTarget');
  if (shots && shots.home !== shots.away) {
    const [a, b] = [shots.home, shots.away].sort((x, y) => y - x);
    parts.push(`${shots.home > shots.away ? m.home.name : m.away.name} remató más veces al arco: ${a} contra ${b}.`);
  }
  return parts.join(' ');
}

const KIND: Record<MatchEvent['kind'], string> = { goal: 'Gol', yellow: 'Amarilla', red: 'Roja', sub: 'Cambio' };
const Mark = ({ kind }: { kind: MatchEvent['kind'] }) => (
  <span className={`mark mark--${kind}`} role="img" aria-label={KIND[kind]}>{kind === 'sub' ? <Icon name="sub" size={16} /> : null}</span>);

function Timeline({ m, events }: { m: Match; events: MatchEvent[] }) {
  const second = events.findIndex((e) => e.period > 1);
  const reached = m.phase === 'post' || m.period > 1 || m.status === 'Entretiempo';
  const cut = second < 0 ? events.length : second;
  const half = events.slice(0, cut).filter((e) => e.score).at(-1)?.score ?? '0 – 0';
  const item = (e: MatchEvent) => {
    const goal = e.kind === 'goal';
    return (
      <li key={e.id} className={`event event--${e.side ?? 'home'}${goal ? ' is-goal' : ''}`}>
        <span className="event__min">{e.minute}</span>
        <span className="event__what"><Mark kind={e.kind} /><span>
          <strong>{e.name}</strong>{goal && <small>Gol, {e.score}</small>}{e.note && <small>{e.note}</small>}
        </span></span>
      </li>
    );
  };
  return (
    <ol className="timeline">
      <li className="stop"><span>Comienzo <b>0'</b></span></li>
      {events.slice(0, cut).map(item)}
      {reached && <li className="stop"><span>Entretiempo <b>{half}</b></span></li>}
      {events.slice(cut).map(item)}
      {m.status !== 'Entretiempo' && <li className="stop is-now"><span>{m.phase === 'in' ? <>En juego <b>{m.status}</b></> : <>{m.status} <b>{m.home.score} – {m.away.score}</b></>}</span></li>}
    </ol>
  );
}

function Pitch({ home, away, m }: { home: Player[][]; away: Player[][]; m: Match }) {
  const colors = pair(m.home, m.away);
  const row = (players: Player[], color: string, team: string) => (
    <div className="pitch__row" key={players[0].id}>{players.map((p) => (
      <a key={p.id} href={`#/jugador/${team}/${p.id}`}>
        <b style={{ background: color, color: ink(color) }}>{p.jersey}</b><span>{p.name.split(' ').slice(p.name.split(' ').length > 1 ? 1 : 0).join(' ')}</span>
      </a>))}</div>);
  return (
    <div className="pitch">
      <svg viewBox="0 0 358 640" preserveAspectRatio="none" aria-hidden="true"><path d="M12 12h334v616H12zM12 320h334M99 12v62h160V12M99 628v-62h160v62" /><circle cx="179" cy="320" r="46" /></svg>
      <div className="pitch__team">{home.map((l) => row(l, colors[0], m.home.id))}</div>
      <div className="pitch__team">{[...away].reverse().map((l) => row(l, colors[1], m.away.id))}</div>
    </div>
  );
}
const TeamLine = ({ side, lineup }: { side: Match['home']; lineup?: Lineup }) => (
  <p className="team-line"><Crest side={side} /><b>{side.name}</b><span>{lineup?.formation}</span></p>);
const PlayerList = ({ players, team }: { players: Player[]; team: string }) => (
  <ul>{players.map((p) => <li key={p.id}><span>{p.jersey}</span><a href={`#/jugador/${team}/${p.id}`}>{p.name}</a>{p.subbedIn && <small>entró</small>}{p.subbedOut && <small>salió</small>}</li>)}</ul>);

function Lineups({ d }: { d: MatchDetail }) {
  const { match: m, home, away } = d;
  if (!home && !away) return <State>Todavía no hay formaciones.</State>;
  const [h, a] = [home ? lines(home) : [], away ? lines(away) : []];
  const drawn = h.length > 0 && a.length > 0;
  const columns = (starter: boolean) => (
    <div className="bench">{([[m.home, home], [m.away, away]] as const).map(([s, l]) => (
      <div key={s.id}><h3>{s.name}</h3><PlayerList team={s.id} players={(l?.players ?? []).filter((p) => p.starter === starter)} /></div>))}</div>);
  return (
    <>
      <section>{drawn ? <><TeamLine side={m.home} lineup={home} /><Pitch home={h} away={a} m={m} /><TeamLine side={m.away} lineup={away} /></>
        : <><Head title="Titulares" />{columns(true)}</>}</section>
      <section><Head title="Suplentes" />{columns(false)}</section>
    </>
  );
}

function Where({ m }: { m: Match }) {
  const { platforms } = useSettings();
  const [editing, setEditing] = useState(false);
  const mine = platforms[m.leagueId];
  return (
    <section><Head title="Dónde verlo" />
      {editing
        ? <form className="where" onSubmit={(e) => {
          e.preventDefault();
          const value = String(new FormData(e.currentTarget).get('platform')).trim();
          const { [m.leagueId]: _, ...rest } = platforms;
          updateSettings({ platforms: value ? { ...rest, [m.leagueId]: value } : rest });
          setEditing(false);
        }}>
          <label>Tu plataforma para {m.leagueName}<input type="text" name="platform" defaultValue={mine} autoFocus maxLength={40} /></label>
          <Button type="submit">Guardar</Button>
        </form>
        : <div className="where">
          <p>{mine || m.tvUS.join(', ') || 'Sin datos de TV'}<small>{mine ? `Tu plataforma para ${m.leagueName}` : m.tvUS.length ? 'Dato de la fuente para EE. UU.' : 'Puedes escribir dónde lo ves.'}</small></p>
          {m.leagueId && <Button variant="secondary" onClick={() => setEditing(true)}>Cambiar plataforma</Button>}
        </div>}
    </section>
  );
}

export function MatchPage({ id }: { id: string }) {
  const [tab, setTab] = useState<'events' | 'stats' | 'lineups'>('events');
  const { hideScores } = useSettings();
  const [revealed, setRevealed] = useState(false);
  const { data, isPending, isError, refetch } = useQuery(matchQuery(id));
  const forecast = useForecast(data?.match);
  if (isPending) return <State>Cargando partido…</State>;
  if (!data) return <State onRetry={() => refetch()}>No se pudo cargar el partido.</State>;
  const { match: m } = data;
  const hidden = hideScores && m.played && !revealed;
  return (
    <div className="page">
      <div className="banner">
        <BackBar href="#/" text="Partidos" />
        <header><h1 className="sr">{m.home.name} contra {m.away.name}</h1><p>{[m.leagueName, data.venue].filter(Boolean).join(', ')}</p>
          <div className="board-links"><a href={`#/equipo/${m.home.id}`} aria-label={`Ver ${m.home.name}`} /><a href={`#/equipo/${m.away.id}`} aria-label={`Ver ${m.away.name}`} /><Scoreboard m={m} size={56} hidden={hidden} /></div>
        </header>
        {forecast && !hidden && <OddsLine odds={forecast.now} home={m.home.name} away={m.away.name} />}
      </div>
      {hidden ? <State>El resultado está oculto. <Button onClick={() => setRevealed(true)}>Mostrar resultado</Button></State> : <>
        <Tabs label="Detalle del partido" value={tab} onChange={setTab} options={[['events', 'Resumen'], ['stats', 'Estadísticas'], ['lineups', 'Formación']]} />
        <div className="body">
          {isError && <p className="warn" role="status">Sin conexión con la fuente: el marcador puede estar atrasado.</p>}
          {tab === 'events' && <>
            {forecast && <section><Head title={m.phase === 'pre' ? 'Pronóstico' : 'Por qué va así el pronóstico'} /><p className="prose">{explain(data, forecast)}</p></section>}
            {m.played && <section><Head title="Lo que pasó" />{data.events.length || m.phase === 'in' ? <Timeline m={m} events={data.events} /> : <p className="muted">La fuente no tiene los eventos de este partido.</p>}</section>}
            {m.phase === 'pre' && <section><Head title="Cuándo" /><p className="prose">{shortDate(m.date)}, {kickoff(m.date)}</p></section>}
            <Where m={m} />
          </>}
          {tab === 'stats' && (data.stats.length ? <section><StatBars rows={data.stats} m={m} /></section>
            : <State>{m.phase === 'pre' ? 'Las estadísticas aparecerán cuando empiece el partido.' : 'La fuente no tiene estadísticas de este partido.'}</State>)}
          {tab === 'lineups' && <Lineups d={data} />}
        </div></>}
    </div>
  );
}
