import { useEffect, useRef } from 'react';
import type { Player, Shot, Side } from './espn';
import { RESULT } from './ShotMap';
import { Crest } from './ui';

export type Chosen = { player: Player; side: Side };
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Números de un jugador en este partido. */
export function PlayerCard({ chosen: { player: p, side }, shots, onClose }: { chosen: Chosen; shots: Shot[]; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current!; d.showModal(); return () => d.close(); }, []);
  const n = (k: string) => p.stats[k] ?? 0;
  const always: [string, string][] = p.position === 'G'
    ? [['saves', 'Atajadas'], ['goalsConceded', 'Goles recibidos']]
    : [['totalGoals', 'Goles'], ['goalAssists', 'Asistencias'], ['totalShots', 'Remates'], ['shotsOnTarget', 'Al arco'], ['foulsCommitted', 'Faltas'], ['foulsSuffered', 'Faltas recibidas']];
  const sometimes: [string, string][] = [['offsides', 'Offsides'], ['yellowCards', 'Amarillas'], ['redCards', 'Rojas'], ['ownGoals', 'Goles en contra']];
  const own = shots.filter((s) => plain(s.player) === plain(p.name));
  return (
    <dialog ref={box} className="sheet" aria-labelledby="sheet-name" onClose={onClose} onClick={(e) => { if (e.target === box.current) onClose(); }}>
      <div className="sheet__body">
        <div className="head"><p className="team-line"><Crest side={side} size={32} /><span><b id="sheet-name">{p.name}</b><small>{side.name}, {p.jersey}{p.subbedIn ? ', entró' : ''}{p.subbedOut ? ', salió' : ''}</small></span></p></div>
        <div className="bigs bigs--3">{[...always, ...sometimes.filter(([k]) => n(k))].map(([k, label]) => <div className="big" key={k}><b>{n(k)}</b><span>{label}</span></div>)}</div>
        {own.length > 0 && <ul className="sheet__shots">{own.map((s) => <li key={s.id}><b>{s.minute}</b> {RESULT[s.kind]}</li>)}</ul>}
        <div className="buttons"><button type="button" className="jl-btn jl-btn--secondary" onClick={onClose}>Cerrar</button><a className="jl-btn jl-btn--primary" href={`#/jugador/${side.id}/${p.id}`}>Ver su temporada</a></div>
      </div>
    </dialog>
  );
}
