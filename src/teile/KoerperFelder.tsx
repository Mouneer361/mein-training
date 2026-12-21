import { useState } from 'react';
import { db } from '../db/db';
import { koerperSpeichern } from '../db/koerper';
import { tagDatum } from '../domain/datum';
import { zahlLesen } from '../domain/training';

interface Feld {
  name: string;
  min: number;
  max: number;
  /** Nur ganze Zahlen. */
  ganz?: boolean;
}

/** Ein oder zwei Zahlen mit Datum. Mindestens eine muss ausgefüllt sein. */
function Eintragen({ felder, onSpeichern }: { felder: Feld[]; onSpeichern: (datum: string, werte: (number | undefined)[]) => Promise<unknown> }) {
  const [texte, setTexte] = useState(() => felder.map(() => ''));
  const [datum, setDatum] = useState(tagDatum);
  const [meldung, setMeldung] = useState('');
  const heute = tagDatum();
  const werte = texte.map((t) => zahlLesen(t));
  const ok = texte.some((t) => t.trim()) && texte.every((t, i) => {
    const w = werte[i], f = felder[i];
    return !t.trim() || (w != null && w >= f.min && w <= f.max && (!f.ganz || Number.isInteger(w)));
  });
  return (
    <>
      <div className="zahlen">
        {felder.map((f, i) => (
          <label key={f.name} className="feld">
            {f.name}
            <input inputMode={f.ganz ? 'numeric' : 'decimal'} autoComplete="off" value={texte[i]} onChange={(e) => { setMeldung(''); setTexte(texte.map((t, k) => (k === i ? e.target.value : t))); }} />
          </label>
        ))}
        <label className="feld">Tag<input type="date" value={datum} max={heute} onChange={(e) => setDatum(e.target.value || heute)} /></label>
        <button
          type="button"
          className="knopf unten"
          disabled={!ok || datum > heute}
          onClick={() => void onSpeichern(datum, werte).then(
            () => { setTexte(felder.map(() => '')); setMeldung('Gespeichert ✓'); },
            () => setMeldung('Das konnte nicht gespeichert werden. Bitte noch einmal versuchen.'),
          )}
        >
          Speichern
        </button>
      </div>
      {meldung && <p className="leise" role="status">{meldung}</p>}
      {!ok && texte.some((t) => t.trim()) && <p className="leise">Möglich: {felder.map((f) => `${f.name} ${f.min}–${f.max.toLocaleString('de-DE')}`).join(', ')}</p>}
    </>
  );
}

export const GewichtFelder = ({ mitBauch }: { mitBauch?: boolean }) => (
  <Eintragen
    felder={[{ name: 'Gewicht (kg)', min: 35, max: 250 }, ...(mitBauch ? [{ name: 'Bauch (cm)', min: 50, max: 200 }] : [])]}
    onSpeichern={(datum, [gewichtKg, bauchCm]) =>
      koerperSpeichern(db, datum, { ...(gewichtKg != null ? { gewichtKg } : {}), ...(bauchCm != null ? { bauchCm } : {}) })
    }
  />
);

export const LaufFelder = () => (
  <Eintragen
    felder={[{ name: 'Minuten', min: 1, max: 600, ganz: true }, { name: 'Schritte', min: 1, max: 100000, ganz: true }]}
    onSpeichern={(datum, [minuten, schritte]) => db.laufen.add({ datum, ...(minuten != null ? { minuten } : {}), ...(schritte != null ? { schritte } : {}) })}
  />
);
