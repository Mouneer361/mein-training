import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { EINSTIEG_TRAININGS } from '../domain/training';
import type { PausenSignal } from '../domain/types';
import { signalGeben, STANDARD_SIGNAL, tonVorbereiten } from '../geraet/signal';
import { sicherungEinspielen, sicherungPruefen } from '../db/sicherung';
import { datumKurz, tagDatum } from '../domain/datum';
import { sichern } from '../geraet/sichern';
import { Bericht, PlanEinfuegen } from '../teile/Bericht';

export function Mehr() {
  const [meldung, setMeldung] = useState('');
  const [offen, setOffen] = useState<'bericht' | 'plan'>();
  const datei = useRef<HTMLInputElement>(null);
  const zahlen = useLiveQuery(async () => ({
    uebungen: await db.uebungen.count(),
    plaene: await db.plaene.count(),
    trainings: await db.trainings.count(),
    saetze: await db.saetze.count(),
  }), []);

  const einst = useLiveQuery(() => db.einstellungen.get('ich'), []);

  const exportieren = (art: 'teilen' | 'datei') => void sichern(art).then(setMeldung, () => setMeldung('Das hat nicht geklappt. Bitte noch einmal versuchen.'));

  async function importieren(f: File | undefined) {
    if (!f) return;
    try {
      const inhalt: unknown = JSON.parse(await f.text());
      if (!sicherungPruefen(inhalt)) throw new Error('Das ist keine gültige Sicherungsdatei.');
      const jetzt = await db.trainings.count();
      if (!confirm(`In der App: ${jetzt} Trainings.\nIn der Sicherung vom ${datumKurz(tagDatum(new Date(inhalt.erstellt)))}: ${inhalt.daten.trainings.length} Trainings.\n\nAlles in der App durch die Sicherung ersetzen?`)) return;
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
        <p className="leise">
          Deine Daten liegen nur auf diesem Gerät. {einst?.letzteSicherung ? `Letzte Sicherung: ${new Date(einst.letzteSicherung).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}.` : 'Noch keine Sicherung gemacht.'} Fotos sind nicht dabei.
        </p>
        <div className="knoepfe">
          <button className="knopf" onClick={() => exportieren('teilen')}>Sichern und teilen (z. B. Google Drive)</button>
          <button className="knopf zweit" onClick={() => exportieren('datei')}>Als Datei speichern</button>
          <button className="knopf zweit" onClick={() => datei.current?.click()}>Sicherung einspielen</button>
        </div>
        <input ref={datei} type="file" accept="application/json,text/plain,.json,.txt" hidden onChange={(e) => importieren(e.target.files?.[0])} />
        {meldung && <p role="status">{meldung}</p>}
      </div>
      <div className="karte">
        <strong>Claude als Trainer</strong>
        <p className="leise">Schick deine Woche in den Claude-Chat und hol dir einen angepassten Plan zurück. Es geht nichts von allein raus.</p>
        <div className="knoepfe">
          <button type="button" className="knopf zweit" onClick={() => setOffen('bericht')}>Wochenbericht teilen</button>
          <button type="button" className="knopf zweit" onClick={() => setOffen('plan')}>Plan aus dem Chat einfügen</button>
        </div>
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
        <label className="haken">
          <input type="checkbox" checked={!einst?.aufwaermAus} onChange={(e) => void db.einstellungen.update('ich', { aufwaermAus: !e.target.checked })} />
          Aufwärmsätze vorschlagen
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
      <details className="karte">
        <summary><strong>Quellen und Lizenzen</strong></summary>
        <ul className="quellen leise">
          <li>Übungszeichnungen: <a href="https://github.com/bryllim/workout-guide" target="_blank" rel="noreferrer">Workout Guide</a> von Bryl Lim, teils nach <a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer">Everkinetic</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>; verkleinert und umgewandelt.</li>
          <li>Körperkarte: <a href="https://github.com/vulovix/body-muscles" target="_blank" rel="noreferrer">body-muscles</a> von Ivan Vulović, <a href="./uebungen/body-muscles-LICENSE.txt" target="_blank" rel="noreferrer">Apache-2.0</a>; angepasst.</li>
          <li>Lebensmittel: Max Rubner-Institut (2025), <a href="https://blsdb.de" target="_blank" rel="noreferrer">Bundeslebensmittelschlüssel (BLS), Version 4.0</a>, DOI 10.25826/Data20251217-134202-0, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>; gekürzt und gerundet.</li>
          <li>Barcode-Produkte: <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>, <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">ODbL</a>.</li>
        </ul>
      </details>
      {offen === 'bericht' && <Bericht onZu={() => setOffen(undefined)} />}
      {offen === 'plan' && <PlanEinfuegen onZu={() => setOffen(undefined)} />}
      <p className="leise mitte">Version {__APP_VERSION__}</p>
    </>
  );
}
