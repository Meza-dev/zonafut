import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@tessera-system/tessera';
import type { Match, Side } from './espn';

export function Crest({ side, large }: { side: Pick<Side, 'name' | 'logo'>; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [side.logo]);
  const cls = `crest${large ? ' crest--lg' : ''}`;
  return side.logo && !failed
    ? <img className={cls} src={side.logo} alt="" loading="lazy" onError={() => setFailed(true)} />
    : <span className={`${cls} crest--text`} aria-hidden="true">{side.name.slice(0, 2).toUpperCase()}</span>;
}

export const kickoff = (iso: string) =>
  new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
export const statusText = (m: Match) => (m.phase === 'pre' ? kickoff(m.date) : m.status);

export function State({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return <div className="state" role="status"><p>{children}</p>{onRetry && <Button variant="secondary" onClick={onRetry}>Reintentar</Button>}</div>;
}

export function Tabs<T extends string>({ label, value, options, onChange }:
  { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}
