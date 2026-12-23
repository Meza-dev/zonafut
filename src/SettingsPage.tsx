import { useRef, useState } from 'react';
import { Button } from '@tessera-system/tessera';
import { dayKey } from './espn';
import { LEAGUES } from './leagues';
import { useTitle } from './nav';
import { readSettings, updateSettings, useSettings } from './settings';
import { Head } from './ui';

const OPTIONS = [
  ['onlyMine', 'Mostrar solo mis ligas', `Si lo apagas, Partidos muestra las ${LEAGUES.length}.`],
  ['forecasts', 'Mostrar pronósticos', 'Los porcentajes de quién gana.'],
  ['hideScores', 'Ocultar resultados', 'Para ver un partido grabado sin enterarte.'],
] as const;

export function SettingsPage() {
  useTitle('Ajustes');
  const settings = useSettings();
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'zonafut', settings }, null, 1)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `zonafut-${dayKey(new Date())}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Copia guardada en tus descargas.');
  };
  const open = async (f?: File) => {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!['zonafut', 'futbol'].includes(j?.app)) throw new Error('otro archivo');
      if (!confirm('Esto reemplaza lo que tienes en este dispositivo por lo que hay en la copia. ¿Continuar?')) return;
      updateSettings(readSettings(j.settings));
      setMessage('Copia abierta. Ya tienes tus ligas, equipos y ajustes.');
    } catch { setMessage('Ese archivo no es una copia de esta app.'); }
  };
  return (
    <div className="page">
      <header className="title"><h1>Ajustes</h1></header>
      <div className="body">
        <section><Head title="Partidos" /><div>{OPTIONS.map(([key, title, detail]) => (
          <label className="option" key={key}><span>{title}<small>{detail}</small></span>
            <input type="checkbox" role="switch" className="switch" checked={settings[key]} onChange={(e) => updateSettings({ [key]: e.target.checked })} /></label>))}</div></section>
        <section><Head title="Tus datos" /><p className="muted">Todo se guarda solo en este dispositivo. Para pasarlo a otro, guarda una copia y ábrela allá.</p>
          <div className="buttons"><Button variant="secondary" onClick={save}>Guardar copia</Button><Button variant="secondary" onClick={() => file.current?.click()}>Abrir copia</Button></div>
          <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Archivo de copia" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
          <p className="muted" role="status">{message}</p></section>
      </div>
    </div>
  );
}
