import { useState } from 'react';
import { searchLeagues } from './leagues';
import { updateSettings, useSettings } from './settings';

export function SettingsPage() {
  const { followed, platforms } = useSettings();
  const [text, setText] = useState('');
  return (
    <>
      <h1>Ajustes</h1>
      <p className="lead">Elige tus ligas y escribe dónde ves cada una. Se guarda solo en este dispositivo.</p>
      <input type="text" className="search" aria-label="Buscar liga o país" placeholder="Buscar liga o país" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="list">{searchLeagues(text).map((l) => (
        <div className="setting" key={l.id}>
          <label><input type="checkbox" checked={followed.includes(l.id)} onChange={(e) => updateSettings({
            followed: e.target.checked ? [...followed, l.id] : followed.filter((x) => x !== l.id) })} /> <span>{l.name}<small> {l.region}</small></span></label>
          <input type="text" aria-label={`Plataforma de ${l.name}`} placeholder="Plataforma" value={platforms[l.id] ?? ''}
            onChange={(e) => updateSettings({ platforms: { ...platforms, [l.id]: e.target.value } })} />
        </div>))}</div>
    </>
  );
}
