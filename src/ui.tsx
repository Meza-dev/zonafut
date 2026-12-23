import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@tessera-system/tessera';
import type { Match, Side } from './espn';
import type { Odds } from './forecast';
import { FLAGS, type League } from './leagues';
import { canGoBack } from './nav';
import { useSettings } from './settings';

const ICONS = {
  cal: <path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" />,
  cup: <path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 4 2 5 4 5M16 6h4c0 4-2 5-4 5M12 14v4M8 20h8" />,
  star: <path d="M12 4l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z" />,
  find: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.500-4.500" /></>,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  gear: <><path d="M4 8h10M18 8h2M4 16h2M10 16h10" /><circle cx="16" cy="8" r="2" /><circle cx="8" cy="16" r="2" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18" /></>,
  sub: <path d="M4 9h14M14 5l4 4M20 15H6M10 19l-4-4" />,
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, size = 22, fill }: { name: IconName; size?: number; fill?: boolean }) => (
  <svg className={`icon icon--${name}`} width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>);

function Picture({ src, className, children }: { src?: string; className: string; children: ReactNode }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return src && !failed ? <img className={className} src={src} alt="" loading="lazy" onError={() => setFailed(true)} /> : children;
}
export const Crest = ({ side, size = 24 }: { side: Pick<Side, 'name' | 'logo'>; size?: number }) => (
  <span className="crest" style={{ width: size, height: size, fontSize: size * 0.38 }}>
    <Picture className="crest__img" src={side.logo}><span className="crest__text" aria-hidden="true">{side.name.slice(0, 2).toUpperCase()}</span></Picture>
  </span>);
export const Flag = ({ region }: { region: string }) => (
  <span className="flag"><Picture className="flag__img" src={FLAGS[region] && `https://a.espncdn.com/i/teamlogos/countries/500/${FLAGS[region]}.png`}><Icon name="globe" /></Picture></span>);
/** Bandera del país o, si el torneo no es de un país, su logo. */
export const LeagueBadge = ({ league: l }: { league: League }) => (FLAGS[l.region]
  ? <Flag region={l.region} />
  : <span className="flag"><Picture className="flag__img" src={l.logo ? `https://a.espncdn.com/i/leaguelogos/soccer/500/${l.logo}.png` : undefined}><Icon name="cup" /></Picture></span>);
export const Logo = ({ src }: { src: string }) => <Picture className="card__logo" src={src}><Icon name="cup" size={52} /></Picture>;

export const Star = ({ on, name, onClick }: { on: boolean; name: string; onClick: () => void }) => (
  <button type="button" className="star" aria-pressed={on} aria-label={`Seguir ${name}`} onClick={onClick}><Icon name="star" fill={on} /></button>);

export const kickoff = (iso: string) => new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false });
export const shortDate = (iso: string, weekday = true) => {
  const s = new Date(iso).toLocaleDateString('es', { ...(weekday && { weekday: 'short' }), day: 'numeric', month: 'short' }).replaceAll('.', '').replace(',', '');
  return s[0].toUpperCase() + s.slice(1);
};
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

export const Zones = ({ items }: { items: Map<string, string> }) => items.size > 0 && <p className="zones">{[...items].map(([text, kind]) => <span key={text} className={`zone-${kind}`}>{text}</span>)}</p>;
export const Head = ({ title, children }: { title: string; children?: ReactNode }) => <div className="head"><h2>{title}</h2>{children}</div>;
export const BackBar = ({ href, text, children }: { href: string; text: string; children?: ReactNode }) => (
  <div className="back"><a href={href} onClick={(e) => {
    if (!canGoBack() || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    history.back();
  }}><Icon name="back" size={20} />{canGoBack() ? 'Volver' : text}</a>{children}</div>);

export const OddsLine = ({ odds, home, away }: { odds: Odds; home: string; away: string }) => (
  <p className="odds"><span>Gana {home} <b>{odds[0]} %</b></span><span>Empate <b>{odds[1]} %</b></span><span>Gana {away} <b>{odds[2]} %</b></span></p>);

/** Marcador grande con los dos equipos. */
export function Scoreboard({ m, size = 44, hidden }: { m: Match; size?: number; hidden?: boolean }) {
  const team = (s: Side) => <span className="board__team"><Crest side={s} size={size} /><span>{s.name}</span></span>;
  return (
    <span className="board">
      {team(m.home)}
      <span className="board__mid">
        <strong className={m.played ? '' : 'is-time'}>{!m.played ? kickoff(m.date) : hidden ? '? – ?' : `${m.home.score} – ${m.away.score}`}</strong>
        <span className="board__status">{m.phase === 'pre' ? shortDate(m.date) : m.status}</span>
        {m.played && !hidden && m.home.shootout !== undefined && <span>Penales {m.home.shootout} – {m.away.shootout}</span>}
      </span>
      {team(m.away)}
    </span>
  );
}

export function Row({ m }: { m: Match }) {
  const { platforms, hideScores } = useSettings();
  const tv = m.phase === 'post' ? '' : platforms[m.leagueId] || (m.tvUS.length ? `${m.tvUS.slice(0, 2).join(', ')} (EE. UU.)` : '');
  return (
    <a className="match" href={`#/partido/${m.id}`}>
      <span className="match__name">{m.home.name}</span><Crest side={m.home} />
      <span className="match__mid">
        <strong className={m.played ? '' : 'is-time'}>{!m.played ? kickoff(m.date) : hideScores ? '? – ?' : `${m.home.score} – ${m.away.score}`}</strong>
        {m.phase !== 'pre' && <span className={m.phase === 'in' ? 'is-live' : ''}>{m.status}</span>}
      </span>
      <Crest side={m.away} /><span className="match__name">{m.away.name}</span>
      {tv && <span className="match__tv">{tv}</span>}
    </a>
  );
}
