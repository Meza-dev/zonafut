import { LEAGUES } from './leagues';
import { updateSettings, useSettings } from './settings';

export function SettingsPage() {
  const { followed, platforms } = useSettings();
  return (
    <>
      <h1>Ajustes</h1>
      <p className="lead">Elige tus ligas y escribe dónde ves cada una. Se guarda solo en este dispositivo.</p>
      <div className="list">{LEAGUES.map((l) => (
        <div className="setting" key={l.id}>
          <label><input type="checkbox" checked={followed.includes(l.id)} onChange={(e) => updateSettings({
            followed: e.target.checked ? [...followed, l.id] : followed.filter((x) => x !== l.id) })} /> {l.name}</label>
          <input type="text" aria-label={`Plataforma de ${l.name}`} placeholder="Plataforma" value={platforms[l.id] ?? ''}
            onChange={(e) => updateSettings({ platforms: { ...platforms, [l.id]: e.target.value } })} />
        </div>))}</div>
    </>
  );
}
