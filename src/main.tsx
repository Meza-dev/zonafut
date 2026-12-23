import { Component, StrictMode, useEffect, useRef, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionProvider } from '@tessera-system/tessera';
import '@tessera-system/tessera/styles.css';
import './app.css';
import { Agenda } from './Agenda';
import { addDays } from './espn';
import { FollowingPage } from './FollowingPage';
import { LeaguePage } from './LeaguePage';
import { Leagues } from './LeaguesPage';
import { MatchPage } from './MatchPage';
import { useHash, useScroll, useToday } from './nav';
import { anyOld, tidy, useOldest } from './offline';
import { PlayerPage } from './PlayerPage';
import { SearchPage } from './SearchPage';
import { SettingsPage } from './SettingsPage';
import { TeamPage } from './TeamPage';
import { Icon, kickoff, shortDate, State, type IconName } from './ui';

// 'always': sin conexión también se intenta, y así se llega a la copia guardada.
const client = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1, networkMode: 'always', refetchOnReconnect: true } } });
addEventListener('online', () => { if (anyOld()) client.invalidateQueries(); });
setTimeout(tidy, 5000);

const NAV: [string, string, IconName][] = [['', 'Partidos', 'cal'], ['ligas', 'Ligas', 'cup'], ['siguiendo', 'Siguiendo', 'star'], ['ajustes', 'Ajustes', 'gear']];
const SECTION: Record<string, string> = { liga: 'ligas', ligas: 'ligas', equipo: 'ligas', jugador: 'ligas', siguiendo: 'siguiendo', ajustes: 'ajustes' };

/** Un error en una pantalla no deja la app en blanco. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <State onRetry={() => this.setState({ failed: false })}>Algo falló al mostrar esta pantalla.</State> : this.props.children; }
}

function OldNotice({ page, arg, day }: { page: string; arg: string; day: string }) {
  const part = page === 'partido' ? [`event=${arg}`] : page === 'liga' ? [`/${arg}/`] : page === 'equipo' || page === 'jugador' ? [`teams/${arg}/`]
    : page === 'siguiendo' ? ['fixture=true'] : page === '' || page === 'dia' ? [-1, 0, 1].map((n) => `all/scoreboard?dates=${addDays(day, n).replaceAll('-', '')}`) : [];
  const at = useOldest((url) => part.some((p) => url.includes(p)));
  if (!at) return null;
  const iso = new Date(at).toISOString();
  return <p className="old" role="status"><span>Sin conexión con la fuente. Son datos guardados el {shortDate(iso).toLowerCase()} a las {kickoff(iso)}.</span>
    <button type="button" className="link" onClick={() => client.invalidateQueries()}>Reintentar</button></p>;
}

function App() {
  const hash = useHash();
  const today = useToday();
  const [page = '', arg = '', more = ''] = hash.replace(/^#\/?/, '').split('/');
  const day = /^\d{4}-\d{2}-\d{2}$/.test(arg) ? arg : today;
  const screen = page === 'dia' || !page ? '' : hash;
  const main = useRef<HTMLElement>(null), first = useRef(true);
  useScroll(hash);
  // Al cambiar de pantalla el foco pasa al contenido, para quien navega con teclado o lector.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!main.current?.contains(document.activeElement)) main.current?.focus({ preventScroll: true });
  }, [screen]);
  return (
    <>
      <main ref={main} tabIndex={-1}>
        <OldNotice page={page} arg={arg} day={day} />
        <Guard key={screen}>
        {page === 'partido' ? <MatchPage key={arg} id={arg} />
          : page === 'liga' ? <LeaguePage key={arg} slug={arg} />
          : page === 'ligas' ? <Leagues />
          : page === 'equipo' ? <TeamPage key={arg} id={arg} />
          : page === 'jugador' ? <PlayerPage key={more} team={arg} id={more} />
          : page === 'siguiendo' ? <FollowingPage />
          : page === 'buscar' ? <SearchPage />
          : page === 'ajustes' ? <SettingsPage />
          : <Agenda day={day} today={today} />}
        </Guard>
      </main>
      <nav className="nav" aria-label="Principal">
        {NAV.map(([to, text, icon]) => (
          <a key={to} href={`#/${to}`} aria-current={(SECTION[page] ?? '') === to ? 'page' : undefined}><Icon name={icon} /><span>{text}</span></a>))}
      </nav>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={client}><MotionProvider><App /></MotionProvider></QueryClientProvider></StrictMode>);
