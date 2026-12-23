import { useState } from 'react';
import { Button } from '@tessera-system/tessera';
import { useNews } from './news';
import { useSettings } from './settings';
import { Head } from './ui';

const when = (iso: string) => {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000);
  return days <= 0 ? 'Hoy' : days === 1 ? 'Ayer' : days < 7 ? `Hace ${days} días`
    : new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll('.', '');
};

type Props = { team: { id: string; name: string }; player?: { id: string; name: string } };
/** Un titular puede contar un resultado: si están ocultos, se muestran al pedirlo. */
export function NewsSection(props: Props) {
  const { hideScores } = useSettings();
  const [shown, setShown] = useState(false);
  return hideScores && !shown
    ? <section className="side"><div><Head title="Noticias" /><p className="muted">Los titulares pueden contar resultados.</p><div><Button variant="secondary" onClick={() => setShown(true)}>Mostrar noticias</Button></div></div></section>
    : <Latest {...props} />;
}

function Latest({ team, player }: Props) {
  const { items, ofClub, isPending, isError, refetch } = useNews(team.id, player);
  return (
    <section className="side"><div><Head title="Noticias"><small>ESPN</small></Head>
      {isPending ? <p className="muted">Cargando…</p>
        : !items.length ? <p className="muted">{isError ? <>No se pudieron cargar. <button type="button" className="link" onClick={refetch}>Reintentar</button></> : `La fuente no tiene noticias de ${player?.name ?? team.name}.`}</p>
        : <>{ofClub && <p className="muted">No hay noticias recientes de {player!.name}. Estas son de {team.name}.</p>}
          <ul className="news">{items.map((a) => (
            <li key={a.id}><a href={a.href} target="_blank" rel="noreferrer" lang={a.language}>
              <strong>{a.title}</strong>{a.text && <span>{a.text}</span>}
              <small lang="es">{when(a.date)}{a.language === 'en' && ', en inglés'}</small></a></li>))}</ul></>}
    </div></section>
  );
}
