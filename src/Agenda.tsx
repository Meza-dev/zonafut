import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { addDays, fetchDay, type Match } from './espn';
import { LEAGUES, leagueById } from './leagues';
import { StatBars } from './MatchPage';
import { matchQuery, pollEvery, useForecast } from './queries';
import { useTitle } from './nav';
import { useSettings, type Settings } from './settings';
import { Icon, OddsLine, Row, Scoreboard, State } from './ui';

const order = new Map(LEAGUES.map((l, i) => [l.id, i]));
const rank = (id: string, followed: string[]) => (followed.includes(id) ? followed.indexOf(id) - 1000 : order.get(id) ?? 999);

export function groupByLeague(matches: Match[], followed: string[]) {
  const groups = new Map<string, Match[]>();
  for (const m of matches) {
    const key = m.leagueId || m.leagueName;
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return [...groups.entries()].sort(([a], [b]) => rank(a, followed) - rank(b, followed));
}
/** El destacado: primero lo que se juega ahora, después tus equipos y al final tus ligas. */
export function pickHero(matches: Match[], { teams, followed }: Pick<Settings, 'teams' | 'followed'>): Match | undefined {
  const mine = (m: Match) => teams.some((t) => t.id === m.home.id || t.id === m.away.id);
  const phase = { in: 0, pre: 1, post: 2 };
  return [...matches].sort((a, b) => phase[a.phase] - phase[b.phase] || Number(mine(b)) - Number(mine(a))
    || rank(a.leagueId, followed) - rank(b.leagueId, followed) || a.date.localeCompare(b.date))[0];
}

const wide = matchMedia('(min-width: 1080px)');
const useWide = () => useSyncExternalStore((l) => { wide.addEventListener('change', l); return () => wide.removeEventListener('change', l); }, () => wide.matches);

function Hero({ m }: { m: Match }) {
  const { platforms, hideScores } = useSettings();
  const forecast = useForecast(m);
  const isWide = useWide();
  const { data } = useQuery({ ...matchQuery(m.id), enabled: isWide && m.played && !hideScores });
  const tv = platforms[m.leagueId] || m.tvUS[0];
  return (
    <div className="panel">
      <a className="hero" href={`#/partido/${m.id}`}>
        <span className="hero__top"><span>{m.leagueName}</span>{tv && <span>{tv}{!platforms[m.leagueId] && ' (EE. UU.)'}</span>}</span>
        <Scoreboard m={m} hidden={hideScores} />
        {forecast && !(hideScores && m.played) && <OddsLine odds={forecast.now} home={m.home.name} away={m.away.name} />}
      </a>
      {isWide && <div className="panel__body">
        {!!data?.stats.length && !hideScores && <StatBars rows={data.stats.slice(0, 5)} m={data.match} />}
        <a className="jl-btn jl-btn--primary" href={`#/partido/${m.id}`}>Ver partido completo</a>
      </div>}
    </div>
  );
}

function Days({ day, today }: { day: string; today: string }) {
  const nav = useRef<HTMLElement>(null);
  const first = [addDays(today, -7), day].sort()[0];
  const last = [addDays(today, 14), day].sort()[1];
  const days: string[] = [];
  for (let d = first; d <= last && days.length < 400; d = addDays(d, 1)) days.push(d);
  useEffect(() => {
    const el = nav.current, on = el?.querySelector<HTMLElement>('[aria-current]');
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.clientWidth) / 2;
  }, [day]);
  return (
    <nav className="days" aria-label="Elegir día" ref={nav}>
      {days.map((d) => {
        const date = new Date(`${d}T12:00`);
        return (
          <a key={d} href={`#/dia/${d}`} aria-current={d === day ? 'date' : undefined} aria-label={date.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}>
            <span>{d === today ? 'Hoy' : date.toLocaleDateString('es', { weekday: 'short' }).replace('.', '')}</span><strong>{date.getDate()}</strong>
          </a>
        );
      })}
    </nav>
  );
}

export function Agenda({ day, today }: { day: string; today: string }) {
  useTitle(day === today ? 'Partidos de hoy' : 'Partidos');
  const settings = useSettings();
  const { followed, onlyMine, teams } = settings;
  const visible = (m: Match) => !onlyMine || followed.includes(m.leagueId) || teams.some((t) => t.id === m.home.id || t.id === m.away.id);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['day', day],
    queryFn: ({ signal }) => fetchDay(day, signal),
    refetchInterval: (q) => pollEvery((q.state.data ?? []).filter(visible), 5 * 60_000),
  });
  const shown = (data ?? []).filter(visible);
  const hero = pickHero(shown, settings);
  return (
    <div className="home">
      <header className="home__head">
        <div className="title"><h1>Partidos</h1><a className="round" href="#/buscar" aria-label="Buscar equipo, jugador o liga"><Icon name="find" /></a></div>
        <Days day={day} today={today} />
      </header>
      {hero && <Hero m={hero} />}
      <aside className="home__mine"><h2>Tus ligas</h2>
        {followed.map((id) => leagueById.get(id)).filter((l) => !!l).map((l) => <a key={l.id} href={`#/liga/${l.slug}`}>{l.name}</a>)}
        <a className="link" href="#/ligas">Ver las {LEAGUES.length}</a>
      </aside>
      <div className="home__list">
        {isPending ? <State>Cargando partidos…</State>
          : isError && !data ? <State onRetry={() => refetch()}>No se pudieron cargar los partidos. Revisa tu conexión.</State>
          : !shown.length ? <State>{data.length ? <>No hay partidos de tus ligas este día. Hay {data.length} de otras: <a href="#/ajustes">mostrar todas</a>.</> : 'No hay partidos este día.'}</State>
          : groupByLeague(shown.filter((m) => m !== hero), followed).map(([id, ms]) => {
            const league = leagueById.get(id);
            return (
              <section key={id}>
                <div className="group"><h2>{league ? <a href={`#/liga/${league.slug}`}>{league.name}</a> : ms[0].leagueName}</h2>{league && <span>{league.region}</span>}</div>
                {ms.map((m) => <Row key={m.id} m={m} />)}
              </section>
            );
          })}
      </div>
    </div>
  );
}
