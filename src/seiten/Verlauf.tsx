import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { fertigeTrainings, satzSpeichern, trainingLoeschen, trainingWiederOeffnen } from '../db/training';
import { dauerMinuten, uebungAmOrt } from '../domain/training';
import type { Satz, Training, Uebung } from '../domain/types';
import { useZurueckTaste } from '../geraet/hooks';
import { SatzEingabe } from '../teile/SatzEingabe';
import { SatzListe } from '../teile/SatzListe';

const tagText = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
const monatText = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

export function Verlauf({ onFortsetzen }: { onFortsetzen: () => void }) {
  const [gewaehlt, setGewaehlt] = useState<number>();
  const daten = useLiveQuery(async () => {
    const trainings = await fertigeTrainings(db);
    const anzahl = new Map<number, number>();
    await db.saetze.each((s) => {
      if (!s.aufwaermen) anzahl.set(s.trainingId, (anzahl.get(s.trainingId) ?? 0) + 1);
    });
    return { trainings, anzahl };
  }, []);
  if (!daten) return <p className="leise">Lädt …</p>;

  const training = daten.trainings.find((t) => t.id === gewaehlt);
  if (training) return <Einzeln training={training} onZu={() => setGewaehlt(undefined)} onFortsetzen={onFortsetzen} />;

  return (
    <>
      <h1>Verlauf</h1>
      {!daten.trainings.length && (
        <div className="karte"><p className="leise">Noch keine Trainings. Starte dein erstes unter „Heute“.</p></div>
      )}
      {daten.trainings.map((t, i) => (
        <div key={t.id}>
          {monatText(t.start) !== (i ? monatText(daten.trainings[i - 1].start) : '') && <p className="leise">{monatText(t.start)}</p>}
          <div className="karte">
            <button type="button" className="aufklapp" onClick={() => setGewaehlt(t.id)}>
              <span>
                <strong>{t.name ?? 'Training'}</strong>
                <br />
                <span className="leise">{tagText(t.start)} · {dauerMinuten(t)} Min.{t.beschwerden ? ' · Beschwerden' : ''}</span>
              </span>
              <span className="leise">{daten.anzahl.get(t.id!) ?? 0} Sätze</span>
            </button>
          </div>
        </div>
      ))}
    </>
  );
}

function Einzeln({ training, onZu, onFortsetzen }: { training: Training; onZu: () => void; onFortsetzen: () => void }) {
  const id = training.id!;
  useZurueckTaste(onZu);
  const daten = useLiveQuery(async () => {
    const saetze = await db.saetze.where('trainingId').equals(id).sortBy('nr');
    const ids = [...new Set([...(training.uebungen ?? []).map((x) => x.uebungId), ...saetze.map((s) => s.uebungId)])];
    const uebungen = (await db.uebungen.bulkGet(ids)).filter((u): u is Uebung => !!u);
    return { saetze, uebungen };
  }, [id, training.uebungen]);
  if (!daten) return <p className="leise">Lädt …</p>;

  return (
    <>
      <div className="kopf">
        <div>
          <h1>{training.name ?? 'Training'}</h1>
          <span className="leise">{tagText(training.start)} · {dauerMinuten(training)} Min.</span>
        </div>
        <button type="button" className="knopf zweit klein" onClick={onZu}>Zurück</button>
      </div>
      {daten.uebungen.map((u) => (
        <UebungImVerlauf key={u.id} trainingId={id} u={uebungAmOrt(u, training.ort)} saetze={daten.saetze.filter((s) => s.uebungId === u.id)} />
      ))}
      <div className="karte">
        <TextFeld name="Beschwerden" wert={training.beschwerden} onSpeichern={(beschwerden) => db.trainings.update(id, { beschwerden })} />
        <TextFeld name="Notiz" wert={training.notiz} onSpeichern={(notiz) => db.trainings.update(id, { notiz })} />
      </div>
      <div className="knoepfe">
        {Date.now() - new Date(training.ende!).getTime() < 12 * 3600_000 && (
          <button
            type="button"
            className="knopf zweit"
            onClick={() =>
              void trainingWiederOeffnen(db, id).then((ok) => (ok ? onFortsetzen() : alert('Es läuft schon ein anderes Training. Beende zuerst dieses.')))
            }
          >
            Training fortsetzen
          </button>
        )}
        <button
          type="button"
          className="knopf gefahr"
          onClick={() => {
            if (confirm('Dieses Training mit allen Sätzen löschen? Das lässt sich nicht rückgängig machen.')) void trainingLoeschen(db, id);
          }}
        >
          Training löschen
        </button>
      </div>
    </>
  );
}

function UebungImVerlauf({ trainingId, u, saetze }: { trainingId: number; u: Uebung; saetze: Satz[] }) {
  const [neu, setNeu] = useState(false);
  const letzter = saetze.at(-1);
  return (
    <section className="karte">
      <div className="zeile">
        <h2>{u.name}</h2>
        <button type="button" className="chip" aria-label={`Satz bei ${u.name} nachtragen`} onClick={() => setNeu(!neu)}>{neu ? 'Zu' : '+ Satz'}</button>
      </div>
      {!saetze.length && !neu && <p className="leise">nicht gemacht</p>}
      <SatzListe saetze={saetze} uebung={u} />
      {neu && (
        <SatzEingabe
          uebung={u}
          start={{ gewichtKg: letzter?.gewichtKg, wdh: letzter?.wdh ?? 10, seite: u.einseitig ? (letzter?.seite ?? 'links') : undefined }}
          knopf="Satz nachtragen"
          onSpeichern={(s) => void satzSpeichern(db, trainingId, u.id, s).then(() => setNeu(false))}
        />
      )}
    </section>
  );
}

function TextFeld({ name, wert, onSpeichern }: { name: string; wert?: string; onSpeichern: (t: string | undefined) => unknown }) {
  const [text, setText] = useState(wert ?? '');
  return (
    <label className="feld">
      {name}
      <input value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() !== (wert ?? '') && onSpeichern(text.trim() || undefined)} />
    </label>
  );
}
