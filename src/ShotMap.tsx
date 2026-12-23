import { useState } from 'react';
import { pair } from './colors';
import type { Match, Shot } from './espn';
import { Icon } from './ui';

export const RESULT: Record<Shot['kind'], string> = { goal: 'Gol', target: 'Al arco', off: 'Afuera', blocked: 'Bloqueado', post: 'Al palo' };
const W = 68, L = 105;
/** La fuente mide cada remate hacia el arco rival; el local ataca hacia arriba y la visita hacia abajo. */
export const place = (s: Pick<Shot, 'x' | 'y' | 'side'>): [number, number] => (s.side === 'home'
  ? [(1 - s.y / 100) * W, (1 - s.x / 100) * L] : [(s.y / 100) * W, (s.x / 100) * L]);

export function ShotMap({ shots, m }: { shots: Shot[]; m: Match }) {
  const [index, setIndex] = useState(() => Math.max(0, shots.findIndex((s) => s.kind === 'goal')));
  const colors = pair(m.home, m.away);
  const chosen = shots[Math.min(index, shots.length - 1)];
  const color = (s: Shot) => colors[s.side === 'home' ? 0 : 1];
  const move = (n: number) => setIndex((index + n + shots.length) % shots.length);
  const count = (side: Shot['side']) => shots.filter((s) => s.side === side).length;
  return (
    <div className="shots">
      <p className="shots__team"><b>{m.home.name}</b> ataca hacia arriba, {count('home')} remates</p>
      {/* Se elige el remate más cercano al toque: los puntos son chicos para el dedo. */}
      <svg viewBox={`-2 -3 ${W + 4} ${L + 6}`} aria-hidden="true" onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - box.left) / box.width) * (W + 4) - 2, y = ((e.clientY - box.top) / box.height) * (L + 6) - 3;
        const far = shots.map((s) => { const [a, b] = place(s); return Math.hypot(a - x, b - y); });
        setIndex(far.indexOf(Math.min(...far)));
      }}>
        <path className="shots__field" d={`M0 0H${W}V${L}H0zM0 ${L / 2}H${W}M13.8 0V16.5H54.2V0M24.8 0V5.5H43.2V0M13.8 ${L}V${L - 16.5}H54.2V${L}M24.8 ${L}V${L - 5.5}H43.2V${L}M30.3 0V-2H37.7V0M30.3 ${L}V${L + 2}H37.7V${L}`} />
        <circle className="shots__field" cx={W / 2} cy={L / 2} r="9.15" />
        {[...shots].sort((a, b) => Number(a === chosen) - Number(b === chosen) || Number(a.kind === 'goal') - Number(b.kind === 'goal')).map((s) => {
          const [x, y] = place(s);
          const solid = s.kind === 'goal' || s.kind === 'target';
          return <g key={s.id}>
            {s === chosen && <circle cx={x} cy={y} r="3.6" className="shots__ring" />}
            <circle cx={x} cy={y} r={s.kind === 'goal' ? 2.3 : 1.5} fill={solid ? color(s) : '#fff'} stroke={s.kind === 'goal' ? '#e0a100' : color(s)} strokeWidth={s.kind === 'goal' ? 0.9 : 0.6} />
          </g>;
        })}
      </svg>
      <p className="shots__team"><b>{m.away.name}</b> ataca hacia abajo, {count('away')} remates</p>
      <div className="shots__one">
        <button type="button" className="round" aria-label="Remate anterior" onClick={() => move(-1)}><Icon name="back" size={20} /></button>
        <p aria-live="polite"><b>{chosen.minute} {chosen.player}</b><small>{RESULT[chosen.kind]}, {chosen.side === 'home' ? m.home.name : m.away.name}</small></p>
        <button type="button" className="round" aria-label="Remate siguiente" onClick={() => move(1)}><Icon name="next" size={20} /></button>
      </div>
      <p className="shots__key"><span className="is-goal">Gol</span><span className="is-target">Al arco</span><span>Afuera, bloqueado o al palo</span></p>
    </div>
  );
}
