import { StrictMode, useEffect, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionProvider } from '@tessera-system/tessera';
import '@tessera-system/tessera/styles.css';
import './app.css';
import { Agenda } from './Agenda';
import { dayKey } from './espn';
import { LeaguePage, Leagues } from './LeaguePage';
import { MatchPage } from './MatchPage';
import { SettingsPage } from './SettingsPage';

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } });
const useHash = () => useSyncExternalStore(
  (l) => { addEventListener('hashchange', l); return () => removeEventListener('hashchange', l); }, () => location.hash);

function App() {
  const hash = useHash();
  const [page = '', arg = ''] = hash.replace(/^#\/?/, '').split('/');
  useEffect(() => { scrollTo(0, 0); }, [page, arg]);
  const section = page.startsWith('liga') ? 'ligas' : page === 'ajustes' ? 'ajustes' : '';
  return (
    <>
      <header className="top"><nav aria-label="Principal">
        {[['', 'Partidos'], ['ligas', 'Ligas'], ['ajustes', 'Ajustes']].map(([to, text]) => (
          <a key={to} href={`#/${to}`} aria-current={section === to ? 'page' : undefined}>{text}</a>))}
      </nav></header>
      <main>
        {page === 'partido' ? <MatchPage key={arg} id={arg} />
          : page === 'liga' ? <LeaguePage key={arg} slug={arg} />
          : page === 'ligas' ? <Leagues />
          : page === 'ajustes' ? <SettingsPage />
          : <Agenda day={/^\d{4}-\d{2}-\d{2}$/.test(arg) ? arg : dayKey(new Date())} />}
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={client}><MotionProvider><App /></MotionProvider></QueryClientProvider></StrictMode>);
