import { useState } from 'react';
import { Button } from '@tessera-system/tessera';
import type { FormGame, MatchDetail } from './espn';
import { useSettings } from './settings';
import { Crest, Head, shortDate } from './ui';

const WORD = { G: 'ganó', E: 'empató', P: 'perdió' };
const date = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll('.', '');

const Form = ({ name, games }: { name: string; games: FormGame[] }) => (
  <div className="form"><h3>{name}</h3>
    {games.length ? <ol>{games.map((g) => (
      <li key={g.id}><a href={`#/partido/${g.id}`} aria-label={`${shortDate(g.date)}: ${WORD[g.result]} ${g.own} a ${g.other} contra ${g.rival.name}, ${g.league}`}>
        <Crest side={g.rival} size={26} /><span>{g.own} – {g.other}</span><b className={`form__${g.result}`}>{g.result}</b></a></li>))}</ol> : <p className="muted">Sin partidos recientes en la fuente.</p>}
  </div>);

/** Cómo llegan los dos equipos y sus últimos cruces. */
export function Before({ d: { match: m, form, h2h } }: { d: MatchDetail }) {
  const { hideScores } = useSettings();
  const [shown, setShown] = useState(false);
  const hasForm = form.home.length + form.away.length > 0;
  if (!hasForm && !h2h.length) return null;
  if (hideScores && !shown) return <section><Head title="Antes de este partido" /><div><Button variant="secondary" onClick={() => setShown(true)}>Mostrar resultados anteriores</Button></div></section>;
  const wins = (id: string) => h2h.filter((g) => g.winner === id).length;
  return (
    <>
      {hasForm && <section><Head title={m.phase === 'pre' ? 'Cómo llegan' : 'Cómo llegaban'}><small>Más reciente a la derecha</small></Head>
        <Form name={m.home.name} games={form.home} /><Form name={m.away.name} games={form.away} /></section>}
      {h2h.length > 0 && <section><Head title="Entre ellos"><small>{h2h.length === 1 ? 'Último registrado' : `Últimos ${h2h.length} registrados`}</small></Head>
        <div className="bigs bigs--3"><div className="big"><b>{wins(m.home.id)}</b><span>Ganó {m.home.name}</span></div><div className="big"><b>{h2h.filter((g) => !g.winner).length}</b><span>Empates</span></div><div className="big"><b>{wins(m.away.id)}</b><span>Ganó {m.away.name}</span></div></div>
        <div className="h2h">{h2h.map((g) => <a key={g.id} href={`#/partido/${g.id}`}><small>{date(g.date)}</small><span>{g.home.name}</span><b>{g.home.score} – {g.away.score}</b><span>{g.away.name}</span></a>)}</div></section>}
    </>
  );
}
