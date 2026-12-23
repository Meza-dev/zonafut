import { StrictMode, useEffect, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionProvider } from '@tessera-system/tessera';
import '@tessera-system/tessera/styles.css';
import './app.css';
import { Agenda } from './Agenda';
import { dayKey } from './espn';
import { FollowingPage } from './FollowingPage';
import { LeaguePage } from './LeaguePage';
import { Leagues } from './LeaguesPage';
import { MatchPage } from './MatchPage';
import { PlayerPage } from './PlayerPage';
import { SearchPage } from './SearchPage';
import { SettingsPage } from './SettingsPage';
import { TeamPage } from './TeamPage';
import { Icon, type IconName } from './ui';

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } });
const useHash = () => useSyncExternalStore(
  (l) => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l); }, () => location.hash);

const NAV: [string, string, IconName][] = [['', 'Partidos', 'cal'], ['ligas', 'Ligas', 'cup'], ['siguiendo', 'Siguiendo', 'star'], ['ajustes', 'Ajustes', 'gear']];
const SECTION: Record<string, string> = { liga: 'ligas', ligas: 'ligas', equipo: 'ligas', jugador: 'ligas', siguiendo: 'siguiendo', ajustes: 'ajustes' };

function App() {
  const hash = useHash();
  const [page = '', arg = '', more = ''] = hash.replace(/^#\/?/, '').split('/');
  useEffect(() => { scrollTo(0, 0); }, [page, arg, more]);
  return (
    <>
      <main>
        {page === 'partido' ? <MatchPage key={arg} id={arg} />
          : page === 'liga' ? <LeaguePage key={arg} slug={arg} />
          : page === 'ligas' ? <Leagues />
          : page === 'equipo' ? <TeamPage key={arg} id={arg} />
          : page === 'jugador' ? <PlayerPage key={more} team={arg} id={more} />
          : page === 'siguiendo' ? <FollowingPage />
          : page === 'buscar' ? <SearchPage />
          : page === 'ajustes' ? <SettingsPage />
          : <Agenda day={/^\d{4}-\d{2}-\d{2}$/.test(arg) ? arg : dayKey(new Date())} />}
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
