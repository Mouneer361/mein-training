import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db/db';
import { laufendesTraining } from './db/training';
import { useWachbleiben } from './geraet/hooks';
import { Essen } from './seiten/Essen';
import { Fortschritt } from './seiten/Fortschritt';
import { Heute } from './seiten/Heute';
import { Mehr } from './seiten/Mehr';
import { TrainingSeite } from './seiten/Training';
import { Verlauf } from './seiten/Verlauf';
import { PausenTimer } from './teile/PausenTimer';

type Reiter = 'heute' | 'verlauf' | 'fortschritt' | 'essen' | 'mehr';

const REITER: { id: Reiter; name: string; symbol: string }[] = [
  { id: 'heute', name: 'Heute', symbol: '●' },
  { id: 'verlauf', name: 'Verlauf', symbol: '▤' },
  { id: 'fortschritt', name: 'Fortschritt', symbol: '↗' },
  { id: 'essen', name: 'Essen', symbol: '◔' },
  { id: 'mehr', name: 'Mehr', symbol: '⋯' },
];

/** Schnellstart vom App-Symbol aus: "#gewicht" öffnet gleich die Körperwerte. */
const ZIELE: Record<string, Reiter> = { '#gewicht': 'fortschritt', '#essen': 'essen' };

export function App() {
  const [reiter, setReiter] = useState<Reiter>(() => ZIELE[location.hash] ?? 'heute');
  const [koerperZuerst, setKoerperZuerst] = useState(() => location.hash === '#gewicht');
  useEffect(() => {
    const oeffnen = () => {
      const ziel = ZIELE[location.hash];
      if (!ziel) return;
      setKoerperZuerst(location.hash === '#gewicht');
      setReiter(ziel);
      history.replaceState(history.state, '', location.pathname + location.search);
    };
    oeffnen();
    addEventListener('hashchange', oeffnen);
    return () => removeEventListener('hashchange', oeffnen);
  }, []);
  const daten = useLiveQuery(async () => ({
    training: await laufendesTraining(db),
    signal: (await db.einstellungen.get('ich'))?.pausenSignal,
  }), []);
  const training = daten?.training;
  useWachbleiben(!!training);
  return (
    <div className="app">
      <main className="seite" key={`${reiter}-${training?.id ?? 0}`}>
        {reiter === 'heute' && daten && (training ? <TrainingSeite key={training.id} training={training} /> : <Heute />)}
        {reiter === 'verlauf' && <Verlauf onFortsetzen={() => setReiter('heute')} />}
        {reiter === 'fortschritt' && <Fortschritt start={koerperZuerst ? 'koerper' : 'woche'} />}
        {reiter === 'essen' && <Essen />}
        {reiter === 'mehr' && <Mehr />}
      </main>
      {training && <PausenTimer training={training} signal={daten?.signal} />}
      <nav className="leiste" aria-label="Hauptmenü">
        {REITER.map((r) => (
          <button
            key={r.id}
            className={r.id === reiter ? 'aktiv' : ''}
            aria-current={r.id === reiter ? 'page' : undefined}
            onClick={() => {
              setKoerperZuerst(false);
              setReiter(r.id);
            }}
          >
            <span className="symbol" aria-hidden="true">{r.symbol}</span>
            {r.id === 'heute' && training ? 'Training' : r.name}
          </button>
        ))}
      </nav>
    </div>
  );
}
