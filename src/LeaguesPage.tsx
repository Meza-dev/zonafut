import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@tessera-system/tessera';
import { fetchNextDate } from './espn';
import { groupByRegion, leagueById, LEAGUES, MAIN_REGIONS, POPULAR, searchLeagues, type League } from './leagues';
import { toggleLeague, useSettings } from './settings';
import { Flag, Head, Icon, Logo, shortDate, Star, State } from './ui';

export function LeagueRow({ league: l, flag }: { league: League; flag?: boolean }) {
  const { followed } = useSettings();
  return (
    <li className="item"><a href={`#/liga/${l.slug}`}>{flag && <Flag region={l.region} />}<span>{l.name}{flag && <small>{l.region}</small>}</span></a>
      <Star on={followed.includes(l.id)} name={l.name} onClick={() => toggleLeague(l.id)} /></li>
  );
}

function PopularCard({ league: l }: { league: (typeof POPULAR)[number] }) {
  const { data } = useQuery({ queryKey: ['next', l.slug], queryFn: ({ signal }) => fetchNextDate(l.slug, signal), staleTime: 6 * 3600_000 });
  return (
    <li><a className="card" href={`#/liga/${l.slug}`} style={{ background: l.color }}><Logo src={l.logo} />
      <span>{l.name}<small>{data ? `Próximo: ${shortDate(data, false)}` : data === null ? 'Sin fecha próxima' : l.region}</small></span></a></li>
  );
}

export function Leagues() {
  const { followed } = useSettings();
  const [text, setText] = useState('');
  const [all, setAll] = useState(false);
  const regions = groupByRegion(LEAGUES);
  const found = text.trim() ? searchLeagues(text) : null;
  return (
    <div className="page">
      <header className="title title--stack"><h1>Ligas</h1>
        <label className="search"><Icon name="find" size={20} /><input type="search" aria-label="Buscar liga o país" placeholder={`Buscar entre ${LEAGUES.length} ligas y torneos`} value={text} onChange={(e) => setText(e.target.value)} /></label>
      </header>
      <div className="body">
        {found ? (found.length ? <ul className="items">{found.map((l) => <LeagueRow key={l.id} league={l} flag />)}</ul> : <State>No hay ligas que coincidan con "{text}".</State>) : <>
          <section><Head title="Populares" /><ul className="slider" aria-label="Ligas populares">{POPULAR.map((l) => <PopularCard key={l.slug} league={l} />)}</ul></section>
          {followed.length > 0 && <section><Head title="Tus ligas" /><ul className="items">{followed.map((id) => leagueById.get(id)).filter((l) => !!l).map((l) => <LeagueRow key={l.id} league={l} flag />)}</ul></section>}
          <section><Head title="Todas, por país" />
            <div className="regions">{(all ? regions : regions.slice(0, MAIN_REGIONS.length)).map(([region, leagues]) => (
              <details key={region}><summary><Flag region={region} /><span>{region}</span><small>{leagues.length}</small><Icon name="next" size={18} /></summary>
                <ul className="items">{leagues.map((l) => <LeagueRow key={l.id} league={l} />)}</ul></details>))}</div>
            {!all && <Button variant="secondary" onClick={() => setAll(true)}>Ver los otros {regions.length - MAIN_REGIONS.length} países y regiones</Button>}
          </section>
        </>}
      </div>
    </div>
  );
}
