import { useQueries } from '@tanstack/react-query';
import { addDays, fetchDay } from './espn';
import { highlights } from './importance';
import { leagueById, LEAGUES } from './leagues';
import { pollEvery } from './queries';
import { useSettings } from './settings';
import { Crest, Icon, kickoff, type IconName } from './ui';

const NAV: [string, string, IconName][] = [['', 'Partidos', 'cal'], ['ligas', 'Ligas', 'cup'], ['siguiendo', 'Siguiendo', 'star'], ['ajustes', 'Ajustes', 'gear']];
const SECTION: Record<string, string> = { liga: 'ligas', ligas: 'ligas', equipo: 'ligas', jugador: 'ligas', siguiendo: 'siguiendo', ajustes: 'ajustes' };

function Live({ today, open }: { today: string; open: string }) {
  const { teams, followed, onlyMine, hideScores } = useSettings();
  // De madrugada puede seguir en juego uno que empezó ayer.
  const days = new Date().getHours() < 4 ? [today, addDays(today, -1)] : [today];
  const all = useQueries({ queries: days.map((day) => ({
    queryKey: ['day', day], queryFn: ({ signal }: { signal: AbortSignal }) => fetchDay(day, signal),
    refetchInterval: (q: { state: { data?: Awaited<ReturnType<typeof fetchDay>> } }) => Math.max(60_000, pollEvery(q.state.data ?? [], 5 * 60_000)),
  })) }).flatMap((q) => q.data ?? []);
  const mine = teams.map((t) => t.id);
  const { live, matches } = highlights(onlyMine ? all.filter((m) => followed.includes(m.leagueId) || mine.includes(m.home.id) || mine.includes(m.away.id)) : all, mine);
  if (!matches.length) return null;
  return (
    <section className={`live${live ? ' is-on' : ''}`} aria-label={live ? 'Partidos en vivo' : 'Próximos partidos'}>
      <h2>{live ? 'En vivo' : 'Más tarde'}</h2>
      <ul>{matches.map((m) => {
        const score = !m.played ? kickoff(m.date) : hideScores ? '? – ?' : `${m.home.score} – ${m.away.score}`;
        return <li key={m.id}><a className="chip" href={`#/partido/${m.id}`} aria-current={open === m.id ? 'page' : undefined}
          title={`${m.home.name} – ${m.away.name}, ${m.leagueName}`} aria-label={`${m.home.name} contra ${m.away.name}, ${score}${m.phase === 'in' ? `, ${m.status}` : ''}`}>
          <Crest side={m.home} size={28} /><b>{score}</b><Crest side={m.away} size={28} /></a></li>;
      })}</ul>
    </section>
  );
}

/** Abajo en el celular; a la izquierda, siempre a la vista, en pantallas anchas. */
export function Menu({ page, arg, today }: { page: string; arg: string; today: string }) {
  const { followed } = useSettings();
  return (
    <div className="menu">
      <nav className="nav" aria-label="Principal">
        {NAV.map(([to, text, icon]) => (
          <a key={to} href={`#/${to}`} aria-current={(SECTION[page] ?? '') === to ? 'page' : undefined}><Icon name={icon} /><span>{text}</span></a>))}
      </nav>
      <Live today={today} open={page === 'partido' ? arg : ''} />
      <nav className="menu__mine" aria-labelledby="tus-ligas"><h2 id="tus-ligas">Tus ligas</h2>
        {followed.map((id) => leagueById.get(id)).filter((l) => !!l).map((l) => <a key={l.id} href={`#/liga/${l.slug}`} aria-current={page === 'liga' && arg === l.slug ? 'page' : undefined}>{l.name}</a>)}
        <a className="link" href="#/ligas">Ver las {LEAGUES.length}</a>
      </nav>
    </div>
  );
}
