import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db/db';
import { laufendesTraining } from './db/training';
import { useWachbleiben } from './geraet/hooks';
import { Heute } from './seiten/Heute';
import { Mehr } from './seiten/Mehr';
import { Platzhalter } from './seiten/Platzhalter';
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

export function App() {
  const [reiter, setReiter] = useState<Reiter>('heute');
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
        {reiter === 'fortschritt' && <Platzhalter titel="Fortschritt" text="Diagramme, Rekorde und Körpergewicht (Phase 2)." />}
        {reiter === 'essen' && <Platzhalter titel="Essen" text="Kalorien und Eiweiß pro Tag (Phase 3)." />}
        {reiter === 'mehr' && <Mehr />}
      </main>
      {training && <PausenTimer training={training} signal={daten?.signal} />}
      <nav className="leiste" aria-label="Hauptmenü">
        {REITER.map((r) => (
          <button
            key={r.id}
            className={r.id === reiter ? 'aktiv' : ''}
            aria-current={r.id === reiter ? 'page' : undefined}
            onClick={() => setReiter(r.id)}
          >
            <span className="symbol" aria-hidden="true">{r.symbol}</span>
            {r.id === 'heute' && training ? 'Training' : r.name}
          </button>
        ))}
      </nav>
    </div>
  );
}
