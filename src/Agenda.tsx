import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { addDays, dayKey, fetchDay, type Match } from './espn';
import { LEAGUES, leagueById } from './leagues';
import { useSettings } from './settings';
import { Crest, State, statusText, Tabs } from './ui';

const order = new Map(LEAGUES.map((l, i) => [l.id, i]));

export function groupByLeague(matches: Match[]) {
  const groups = new Map<string, Match[]>();
  for (const m of matches) {
    const key = m.leagueId || m.leagueName;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return [...groups.entries()].sort(([a], [b]) => (order.get(a) ?? 999) - (order.get(b) ?? 999));
}

export function Row({ m, platform }: { m: Match; platform?: string }) {
  const tv = platform || (m.tvUS.length ? `${m.tvUS.slice(0, 2).join(', ')} (EE. UU.)` : '');
  return (
    <a className="match" href={`#/partido/${m.id}`}>
      <span className={`match__time${m.phase === 'in' ? ' is-live' : ''}`}>{statusText(m)}</span>
      <span className="match__teams">
        {[m.home, m.away].map((s, i) => (
          <span className="match__team" key={i}>
            <Crest side={s} /><span className="match__name">{s.name}</span>
            <span className="match__score">{s.score}{s.shootout !== undefined && m.played ? <small> ({s.shootout})</small> : null}</span>
          </span>
        ))}
      </span>
      {tv && <span className="match__tv">{tv}</span>}
    </a>
  );
}

export function Agenda({ day }: { day: string }) {
  const { followed, platforms } = useSettings();
  const [scope, setScope] = useState<'mine' | 'live' | 'all'>('all');
  const today = dayKey(new Date());
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['day', day],
    queryFn: ({ signal }) => fetchDay(day, signal),
    refetchInterval: (q) => (q.state.data?.some((m) => m.phase === 'in') ? 30_000 : 5 * 60_000),
  });
  const shown = (data ?? []).filter((m) =>
    scope === 'all' || (scope === 'live' ? m.phase === 'in' : followed.includes(m.leagueId)));
  const live = (data ?? []).filter((m) => m.phase === 'in').length;

  return (
    <>
      <h1>Partidos</h1>
      <nav className="days" aria-label="Día">
        {Array.from({ length: 9 }, (_, i) => addDays(today, i - 1)).map((d) => {
          const date = new Date(`${d}T12:00`);
          return (
            <a key={d} href={`#/dia/${d}`} aria-current={d === day ? 'date' : undefined}>
              <span>{d === today ? 'Hoy' : date.toLocaleDateString('es', { weekday: 'short' })}</span>
              <strong>{date.getDate()}</strong>
            </a>
          );
        })}
      </nav>
      <Tabs label="Filtrar partidos" value={scope} onChange={setScope}
        options={[['all', 'Todos'], ['live', `En vivo${live ? ` ${live}` : ''}`], ['mine', 'Mis ligas']]} />
      {isPending ? <State>Cargando partidos…</State>
        : isError && !data ? <State onRetry={() => refetch()}>No se pudieron cargar los partidos. Revisa tu conexión.</State>
        : !shown.length ? <State>{scope === 'mine' && data.length
          ? `No hay partidos de tus ligas este día. En "Todos" hay ${data.length}.`
          : 'No hay partidos para mostrar.'}</State>
        : groupByLeague(shown).map(([id, ms]) => {
          const league = leagueById.get(id);
          return (
            <section key={id} className="group">
              <h2>{league ? <a href={`#/liga/${league.slug}`}>{league.name}</a> : ms[0].leagueName}{league && <small> {league.region}</small>}</h2>
              <div className="list">{ms.map((m) => <Row key={m.id} m={m} platform={platforms[id]} />)}</div>
            </section>
          );
        })}
    </>
  );
}
