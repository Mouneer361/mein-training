import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MUSKEL_NAMEN } from '../data/namen';
import { db } from '../db/db';
import { fertigeTrainings } from '../db/training';
import { einheiten, SAETZE_ZIEL, wochenblick } from '../domain/auswertung';
import { datumKurz, tagDatum, tagPlus } from '../domain/datum';
import { e1rm, fmtKg } from '../domain/progression';
import { satzText, wochenStart } from '../domain/training';
import type { Muskel, Uebung } from '../domain/types';
import { Koerperkarte } from '../teile/Koerperkarte';
import { Kurve } from '../teile/Kurve';
import { WochenText } from '../teile/WochenText';
import { Koerper } from './Koerper';

export type Bereich = 'woche' | 'uebungen' | 'koerper';
const BEREICHE: { id: Bereich; name: string }[] = [
  { id: 'woche', name: 'Woche' },
  { id: 'uebungen', name: 'Übungen' },
  { id: 'koerper', name: 'Körper' },
];

export function Fortschritt({ start = 'woche' }: { start?: Bereich }) {
  const [bereich, setBereich] = useState<Bereich>(start);
  return (
    <>
      <h1>Fortschritt</h1>
      <div className="chips reiter" role="group" aria-label="Bereich">
        {BEREICHE.map((b) => (
          <button key={b.id} type="button" className={`chip${b.id === bereich ? ' aktiv' : ''}`} aria-pressed={b.id === bereich} onClick={() => setBereich(b.id)}>{b.name}</button>
        ))}
      </div>
      {bereich === 'woche' && <Woche />}
      {bereich === 'uebungen' && <Uebungen />}
      {bereich === 'koerper' && <Koerper />}
    </>
  );
}

/** Alles, was der Wochenblick braucht. */
export function useWochenDaten(montag: Date) {
  const von = tagDatum(montag);
  return useLiveQuery(async () => {
    const trainings = await fertigeTrainings(db);
    const uebungen = await db.uebungen.toArray();
    const nachId = new Map(uebungen.map((u) => [u.id, u]));
    const tag = new Date(`${von}T00:00:00`);
    const saetze = await db.saetze.toArray();
    const blick = wochenblick(tag, {
      trainings, saetze, nachId,
      koerper: await db.koerper.toArray(), laufen: await db.laufen.toArray(), essen: await db.essen.toArray(),
    });
    return { blick, trainings, uebungen, saetze };
  }, [von]);
}

const HAUPT: Muskel[] = ['brust', 'ruecken', 'schultern', 'quadrizeps', 'beinbeuger', 'gesaess', 'bizeps', 'trizeps', 'waden', 'rumpf', 'schulterblatt', 'unterarme', 'fuesse'];

function Woche() {
  const [zurueck, setZurueck] = useState(0);
  const montag = wochenStart(new Date());
  montag.setDate(montag.getDate() - 7 * zurueck);
  const daten = useWochenDaten(montag);
  const von = tagDatum(montag);
  if (!daten) return <p className="leise">Lädt …</p>;
  const { muskeln } = daten.blick;
  return (
    <>
      <div className="zeile wechsel">
        <button type="button" className="chip" aria-label="Woche davor" onClick={() => setZurueck(zurueck + 1)}>‹</button>
        <strong>{zurueck === 0 ? 'Diese Woche' : zurueck === 1 ? 'Letzte Woche' : `${datumKurz(von)} – ${datumKurz(tagPlus(von, 6))}`}</strong>
        <button type="button" className="chip" aria-label="Woche danach" disabled={zurueck === 0} onClick={() => setZurueck(zurueck - 1)}>›</button>
      </div>
      <div className="karte"><WochenText blick={daten.blick} /></div>
      <div className="karte">
        <strong>Sätze pro Muskel</strong>
        <p className="leise">Richtwert: ab {SAETZE_ZIEL} Sätzen pro Woche wächst ein Muskel besser. Weniger hält ihn auch.</p>
        <Koerperkarte saetze={muskeln} />
        <ul className="balken">
          {HAUPT.map((m) => {
            const n = Math.round((muskeln.get(m) ?? 0) * 2) / 2;
            return (
              <li key={m}>
                <span>{MUSKEL_NAMEN[m]}</span>
                <span className="bahn" aria-hidden="true"><i style={{ width: `${Math.min(100, (n / 20) * 100)}%` }} /><b /></span>
                <span>{fmtKg(n)}</span>
              </li>
            );
          })}
        </ul>
        <p className="leise">Der Strich steht bei {SAETZE_ZIEL}. Nebenmuskeln zählen halb: Brustpresse gibt 1 für die Brust und ½ für den Trizeps.</p>
      </div>
    </>
  );
}

type Mass = 'gewicht' | 'maximal' | 'wdh';

function Uebungen() {
  const [id, setId] = useState<string>();
  const [mass, setMass] = useState<Mass>('gewicht');
  const daten = useLiveQuery(async () => {
    const saetze = await db.saetze.toArray();
    const zahl = new Map<string, Set<number>>();
    for (const s of saetze) if (!s.aufwaermen) zahl.set(s.uebungId, (zahl.get(s.uebungId) ?? new Set()).add(s.trainingId));
    const uebungen = (await db.uebungen.bulkGet([...zahl.keys()])).filter((u): u is Uebung => !!u);
    uebungen.sort((a, b) => zahl.get(b.id)!.size - zahl.get(a.id)!.size || a.name.localeCompare(b.name, 'de'));
    return { saetze, uebungen };
  }, []);
  if (!daten) return <p className="leise">Lädt …</p>;
  const u = daten.uebungen.find((x) => x.id === id) ?? daten.uebungen[0];
  if (!u) return <div className="karte"><p className="leise">Hier erscheinen Kurven, sobald du dein erstes Training eingetragen hast.</p></div>;

  const liste = einheiten(u, daten.saetze.filter((s) => s.uebungId === u.id));
  const art: Mass = u.art === 'gewicht' ? mass : 'wdh';
  const punkte = liste
    // Über 10 Wiederholungen wird die geschätzte Maximalkraft ungenau.
    .filter((e) => art !== 'maximal' || e.bester.wdh <= 10)
    .map((e) => {
      const y = art === 'gewicht' ? e.bester.gewichtKg : art === 'maximal' ? Math.round(e1rm(e.bester.gewichtKg, e.bester.wdh)) : e.bester.wdh;
      return { x: Date.parse(e.zeit), y, tag: datumKurz(tagDatum(new Date(e.zeit))), text: art === 'maximal' ? `ca. ${y} kg × 1` : satzText({ ...e.bester, seite: undefined }, u) };
    });
  return (
    <div className="karte">
      <select className="auswahl oben" aria-label="Übung" value={u.id} onChange={(e) => setId(e.target.value)}>
        {daten.uebungen.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      {u.art === 'gewicht' && (
        <div className="chips" role="group" aria-label="Anzeige">
          {([['gewicht', 'Gewicht'], ['wdh', 'Wdh.'], ['maximal', 'Maximalkraft']] as const).map(([m, n]) => (
            <button key={m} type="button" className={`chip${m === mass ? ' aktiv' : ''}`} aria-pressed={m === mass} onClick={() => setMass(m)}>{n}</button>
          ))}
        </div>
      )}
      <p className="leise">
        {art === 'maximal' ? 'Geschätztes Gewicht für 1 Wiederholung, in kg' : art === 'gewicht' ? 'Gewicht im besten Satz pro Training, in kg' : `${u.art === 'zeit' ? 'Sekunden' : 'Wiederholungen'} im besten Satz pro Training`}
      </p>
      {punkte.length ? <Kurve key={u.id + art} name={u.name} punkte={punkte} /> : <p className="leise">Dafür braucht es einen Satz mit höchstens 10 Wiederholungen.</p>}
    </div>
  );
}
