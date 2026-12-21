import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { EINSTIEG_TRAININGS } from '../domain/training';
import type { PausenSignal } from '../domain/types';
import { signalGeben, STANDARD_SIGNAL, tonVorbereiten } from '../geraet/signal';
import { sicherungEinspielen, sicherungErstellen, sicherungsDateiname } from '../db/sicherung';

export function Mehr() {
  const [meldung, setMeldung] = useState('');
  const datei = useRef<HTMLInputElement>(null);
  const zahlen = useLiveQuery(async () => ({
    uebungen: await db.uebungen.count(),
    plaene: await db.plaene.count(),
    trainings: await db.trainings.count(),
    saetze: await db.saetze.count(),
  }), []);

  const einst = useLiveQuery(() => db.einstellungen.get('ich'), []);

  async function exportieren() {
    const inhalt = JSON.stringify(await sicherungErstellen(db));
    const url = URL.createObjectURL(new Blob([inhalt], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = sicherungsDateiname();
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    await db.einstellungen.update('ich', { letzteSicherung: new Date().toISOString() });
    setMeldung('Sicherung gespeichert (Ordner „Downloads“).');
  }

  async function importieren(f: File | undefined) {
    if (!f) return;
    try {
      const inhalt: unknown = JSON.parse(await f.text());
      if (!confirm('Alle Daten in der App durch diese Sicherung ersetzen?')) return;
      await sicherungEinspielen(db, inhalt);
      setMeldung('Sicherung eingespielt.');
    } catch (e) {
      setMeldung(e instanceof Error ? e.message : 'Die Datei konnte nicht gelesen werden.');
    } finally {
      if (datei.current) datei.current.value = '';
    }
  }

  return (
    <>
      <h1>Mehr</h1>
      <div className="karte">
        <strong>Sicherung</strong>
        <p className="leise">Deine Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig als Datei.</p>
        <div className="knoepfe">
          <button className="knopf" onClick={exportieren}>Sicherung speichern</button>
          <button className="knopf zweit" onClick={() => datei.current?.click()}>Sicherung einspielen</button>
        </div>
        <input ref={datei} type="file" accept="application/json,.json" hidden onChange={(e) => importieren(e.target.files?.[0])} />
        {meldung && <p role="status">{meldung}</p>}
      </div>
      <div className="karte">
        <strong>Training</strong>
        <label className="feld">
          Zeichen am Ende der Pause
          <select
            className="auswahl"
            value={einst?.pausenSignal ?? STANDARD_SIGNAL}
            onChange={(e) => {
              const pausenSignal = e.target.value as PausenSignal;
              tonVorbereiten();
              signalGeben(pausenSignal);
              void db.einstellungen.update('ich', { pausenSignal });
            }}
          >
            <option value="vibration">Vibration</option>
            <option value="ton">Ton</option>
            <option value="beides">Vibration und Ton</option>
            <option value="aus">Aus</option>
          </select>
        </label>
        <p className="leise">Der Ton nutzt die Medien-Lautstärke. Für die Vibration muss am Handy das Touch-Feedback an sein.</p>
        <label className="haken">
          <input
            type="checkbox"
            checked={!einst?.einstiegAus}
            onChange={(e) => void db.einstellungen.update('ich', { einstiegAus: !e.target.checked })}
          />
          Leichter Wiedereinstieg (erste {EINSTIEG_TRAININGS} Trainings mit weniger Sätzen)
        </label>
      </div>
      <div className="karte">
        <strong>In der App gespeichert</strong>
        {zahlen && (
          <ul className="liste">
            <li><span>Übungen</span><span>{zahlen.uebungen}</span></li>
            <li><span>Pläne</span><span>{zahlen.plaene}</span></li>
            <li><span>Trainings</span><span>{zahlen.trainings}</span></li>
            <li><span>Sätze</span><span>{zahlen.saetze}</span></li>
          </ul>
        )}
      </div>
      <p className="leise mitte">Version {__APP_VERSION__}</p>
    </>
  );
}
