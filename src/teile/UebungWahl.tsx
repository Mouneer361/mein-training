import { useState } from 'react';
import { GERAETE_NAMEN, MUSKEL_NAMEN } from '../data/namen';
import { db } from '../db/db';
import type { Geraet, Muskel, Ort, Uebung, UebungsArt } from '../domain/types';
import { useZurueckTaste } from '../geraet/hooks';
import { MiniBild } from './UebungBild';

interface Props {
  titel: string;
  uebungen: Uebung[];
  ort: Ort;
  ausser: string[];
  /** Beim Tauschen: Übungen für denselben Muskel stehen zuerst. */
  ersatzFuer?: Uebung;
  dauerhaftMoeglich?: boolean;
  onWahl: (u: Uebung, dauerhaft: boolean) => void;
  onZu: () => void;
}

export function UebungWahl({ titel, uebungen, ort, ausser, ersatzFuer, dauerhaftMoeglich, onWahl, onZu }: Props) {
  const [suche, setSuche] = useState('');
  const [muskel, setMuskel] = useState<Muskel | undefined>(ersatzFuer?.hauptmuskel);
  const [dauerhaft, setDauerhaft] = useState(false);
  const [neu, setNeu] = useState(false);
  useZurueckTaste(onZu);

  const wort = suche.trim().toLowerCase();
  const treffer = uebungen
    .filter((u) => u.orte.includes(ort) && !ausser.includes(u.id))
    .filter((u) => (wort ? u.name.toLowerCase().includes(wort) : !muskel || u.hauptmuskel === muskel))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  return (
    <div className="ueberlagerung" role="dialog" aria-modal="true" aria-label={titel}>
      <div className="kopf">
        <h1>{titel}</h1>
        <button type="button" className="knopf zweit klein" onClick={onZu}>Zurück</button>
      </div>
      {neu ? (
        <EigeneUebung ort={ort} muskel={muskel} name={suche} onFertig={(u) => onWahl(u, dauerhaft)} />
      ) : (
        <>
          <label className="feld">
            Suchen
            <input type="search" value={suche} onChange={(e) => setSuche(e.target.value)} />
          </label>
          <label className="feld">
            Muskel
            <select className="auswahl" value={muskel ?? ''} onChange={(e) => setMuskel((e.target.value || undefined) as Muskel | undefined)}>
              <option value="">Alle</option>
              {Object.entries(MUSKEL_NAMEN).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {dauerhaftMoeglich && (
            <label className="haken">
              <input type="checkbox" checked={dauerhaft} onChange={(e) => setDauerhaft(e.target.checked)} />
              Ab jetzt immer (auch im Plan ändern)
            </label>
          )}
          <ul className="saetze">
            {treffer.map((u) => (
              <li key={u.id}>
                <button type="button" className="aufklapp" onClick={() => onWahl(u, dauerhaft)}>
                  <MiniBild id={u.id} />
                  <span className="name">{u.name}</span>
                  <span className="leise">{GERAETE_NAMEN[u.geraet]}</span>
                </button>
              </li>
            ))}
          </ul>
          {!treffer.length && <p className="leise">Nichts gefunden.</p>}
          <div className="knoepfe">
            <button type="button" className="knopf zweit" onClick={() => setNeu(true)}>+ Eigene Übung anlegen</button>
          </div>
        </>
      )}
    </div>
  );
}

function EigeneUebung(p: { ort: Ort; muskel?: Muskel; name: string; onFertig: (u: Uebung) => void }) {
  const [name, setName] = useState(p.name);
  const [muskel, setMuskel] = useState<Muskel>(p.muskel ?? 'brust');
  const [geraet, setGeraet] = useState<Geraet>('maschine');
  const [art, setArt] = useState<UebungsArt>('gewicht');
  const [einseitig, setEinseitig] = useState(false);
  const [schritt, setSchritt] = useState('2.5');

  async function anlegen() {
    const u: Uebung = {
      id: `eigene-${Date.now()}`,
      name: name.trim(),
      hauptmuskel: muskel,
      nebenmuskeln: [],
      geraet,
      orte: p.ort === 'zuhause' ? ['studio', 'zuhause'] : ['studio'],
      art,
      einseitig,
      schrittKg: art === 'zeit' ? 0 : Number(schritt),
      eigene: true,
    };
    await db.uebungen.add(u);
    p.onFertig(u);
  }

  return (
    <div>
      <label className="feld">Name<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
      <label className="feld">
        Muskel
        <select className="auswahl" value={muskel} onChange={(e) => setMuskel(e.target.value as Muskel)}>
          {Object.entries(MUSKEL_NAMEN).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
      </label>
      <label className="feld">
        Gerät
        <select className="auswahl" value={geraet} onChange={(e) => setGeraet(e.target.value as Geraet)}>
          {Object.entries(GERAETE_NAMEN).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
      </label>
      <label className="feld">
        Was wird eingetragen?
        <select className="auswahl" value={art} onChange={(e) => setArt(e.target.value as UebungsArt)}>
          <option value="gewicht">Gewicht und Wiederholungen</option>
          <option value="koerpergewicht">Körpergewicht (Zusatzgewicht möglich)</option>
          <option value="zeit">Sekunden</option>
        </select>
      </label>
      {art !== 'zeit' && (
        <label className="feld">
          Gewichtsschritt
          <select className="auswahl" value={schritt} onChange={(e) => setSchritt(e.target.value)}>
            {['1', '2', '2.5', '5', '10'].map((s) => <option key={s} value={s}>{s.replace('.', ',')} kg</option>)}
          </select>
        </label>
      )}
      <label className="haken">
        <input type="checkbox" checked={einseitig} onChange={(e) => setEinseitig(e.target.checked)} />
        Jede Seite einzeln (links/rechts)
      </label>
      <div className="knoepfe">
        <button type="button" className="knopf" disabled={name.trim().length < 3} onClick={() => void anlegen()}>Anlegen und verwenden</button>
      </div>
    </div>
  );
}
