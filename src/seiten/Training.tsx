import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import {
  letzteEinheit, pauseStarten, startGewichtSetzen, satzSpeichern, trainingBeenden, trainingLoeschen, ueberspringen, uebungHinzufuegen, uebungTauschen,
  type NeuerSatz,
} from '../db/training';
import { aufwaermSaetze, neuAnlaufen, rekorde } from '../domain/auswertung';
import { pauseFuer, uhrzeit } from '../domain/pausen';
import { fmtKg, naechsterVorschlag, zielText } from '../domain/progression';
import { dauerMinuten, istErledigt, naechsterSatz, noetigeSaetze, satzRunde, satzText, uebungAmOrt, zahlLesen } from '../domain/training';
import type { Ort, Satz, Training, TrainingUebung, Uebung } from '../domain/types';
import { useZurueckTaste } from '../geraet/hooks';
import { tonVorbereiten } from '../geraet/signal';
import { SatzEingabe } from '../teile/SatzEingabe';
import { SatzListe } from '../teile/SatzListe';
import { UebungBild } from '../teile/UebungBild';
import { UebungWahl } from '../teile/UebungWahl';

type Wahl = { art: 'neu' } | { art: 'tausch'; alt: Uebung };

export function TrainingSeite({ training }: { training: Training }) {
  const id = training.id!;
  const liste = training.uebungen ?? [];
  const ids = liste.map((x) => x.uebungId).join('|');
  const [offen, setOffen] = useState<string>();
  const [wahl, setWahl] = useState<Wahl>();
  const [beenden, setBeenden] = useState(false);
  const [fehler, setFehler] = useState('');
  const letzterTipp = useRef(0);
  const jetzt = useMinute();

  const uebungen = useLiveQuery(() => db.uebungen.toArray(), []);
  const einst = useLiveQuery(() => db.einstellungen.get('ich'), []);
  const saetze = useLiveQuery(() => db.saetze.where('trainingId').equals(id).sortBy('nr'), [id]);
  const frueher = useLiveQuery(async () => {
    const paare = ids ? ids.split('|').map(async (u) => [u, await letzteEinheit(db, u, id)] as const) : [];
    return new Map(await Promise.all(paare));
  }, [ids, id]);

  const alleFrueher = useLiveQuery(async () => {
    const alle = ids ? await db.saetze.where('uebungId').anyOf(ids.split('|')).toArray() : [];
    return alle.filter((s) => s.trainingId !== id);
  }, [ids, id]);

  if (!uebungen || !saetze || !frueher || !alleFrueher) return <p className="leise">Lädt …</p>;

  const nachId = new Map(uebungen.map((u) => [u.id, uebungAmOrt(u, training.ort)]));
  const heuteVon = (uebungId: string) => saetze.filter((s) => s.uebungId === uebungId);
  const erledigt = (tu: TrainingUebung) => istErledigt(tu, nachId.get(tu.uebungId), heuteVon(tu.uebungId));
  const aktiv = offen ?? liste.find((tu) => !erledigt(tu))?.uebungId;
  const naechste = nachId.get(liste.find((tu) => tu.uebungId !== aktiv && !erledigt(tu))?.uebungId ?? '');
  const anzahlFertig = liste.filter(erledigt).length;

  /** Führt eine Änderung aus und zeigt Fehler an, statt sie zu verschlucken. */
  async function versuchen(tun: () => Promise<void>): Promise<boolean> {
    try {
      await tun();
      setFehler('');
      return true;
    } catch (e) {
      console.error(e);
      setFehler('Das konnte nicht gespeichert werden. Bitte noch einmal versuchen.');
      return false;
    }
  }

  async function speichern(u: Uebung, satz: NeuerSatz) {
    // Doppeltipp-Schutz: Der Knopf sitzt nach dem Speichern an derselben Stelle.
    if (Date.now() - letzterTipp.current < 700) return;
    letzterTipp.current = Date.now();
    tonVorbereiten();
    const ok = await versuchen(() => satzSpeichern(db, id, u.id, satz));
    if (ok) setOffen(u.id);
  }

  if (beenden) {
    return <Abschluss training={training} anzahlSaetze={saetze.length} onZu={() => setBeenden(false)} versuchen={versuchen} fehler={fehler} />;
  }

  return (
    <>
      <div className="kopf">
        <div>
          <h1>{training.name ?? 'Training'}</h1>
          <span className="leise">{dauerMinuten(training, jetzt)} Min. · {anzahlFertig} von {liste.length} Übungen</span>
        </div>
        <button type="button" className="knopf zweit klein" onClick={() => setBeenden(true)}>Beenden</button>
      </div>
      {fehler && <p className="warnung" role="alert">{fehler}</p>}
      {liste.some((x) => x.zielRir === 3) && (
        <p className="leise">Leichter Einstieg: Hör auf, wenn noch etwa 3 Wiederholungen gehen würden.</p>
      )}

      {liste.map((eintrag) => {
        const u = nachId.get(eintrag.uebungId);
        if (!u) return null;
        const tu = { ...eintrag, pauseSek: pauseFuer(u, eintrag) };
        const heute = heuteVon(u.id);
        const arbeit = heute.filter((s) => !s.aufwaermen).length;
        const istAktiv = aktiv === u.id;
        return (
          <section key={u.id} className={`karte${istAktiv ? ' naechste' : erledigt(tu) ? ' fertig' : ''}`}>
            <button type="button" className="aufklapp" aria-expanded={istAktiv} onClick={() => setOffen(istAktiv ? '' : u.id)}>
              <h2>{u.name}</h2>
              <span className="leise">{tu.uebersprungen ? 'übersprungen' : `${erledigt(tu) ? '✓ ' : ''}${arbeit}/${noetigeSaetze(tu, u)}`}</span>
            </button>
            {istAktiv && (
              <UebungOffen
                key={u.id}
                tu={tu}
                u={u}
                heute={heute}
                letzte={frueher.get(u.id) ?? []}
                alle={alleFrueher.filter((s) => s.uebungId === u.id)}
                ort={training.ort}
                aufwaermen={!einst?.aufwaermAus}
                onStartKg={(kg) => void versuchen(() => startGewichtSetzen(db, id, u.id, kg))}
                onSpeichern={(s) => void speichern(u, s)}
                pauseLief={training.satzFertig?.uebungId === u.id && training.satzFertig.runde === satzRunde(u, heute)}
                onPause={(sek) => void versuchen(() => pauseStarten(db, id, sek, u.id, satzRunde(u, heute)))}
                fertig={erledigt(tu)}
                naechste={naechste?.name}
                onWeiter={() => (naechste ? setOffen(naechste.id) : setBeenden(true))}
                onTauschen={() => setWahl({ art: 'tausch', alt: u })}
                onUeberspringen={() =>
                  void versuchen(() => ueberspringen(db, id, u.id, !tu.uebersprungen)).then(() => setOffen(tu.uebersprungen ? u.id : undefined))
                }
              />
            )}
          </section>
        );
      })}

      <div className="knoepfe">
        <button type="button" className="knopf zweit" onClick={() => setWahl({ art: 'neu' })}>+ Übung hinzufügen</button>
        {liste.length > 0 && anzahlFertig === liste.length && (
          <button type="button" className="knopf" onClick={() => setBeenden(true)}>Alles geschafft – Training beenden</button>
        )}
      </div>

      {wahl && (
        <UebungWahl
          titel={wahl.art === 'neu' ? 'Übung hinzufügen' : 'Übung tauschen'}
          uebungen={uebungen}
          ort={training.ort}
          ausser={liste.map((x) => x.uebungId)}
          ersatzFuer={wahl.art === 'tausch' ? wahl.alt : undefined}
          dauerhaftMoeglich={wahl.art === 'tausch' && !!training.planId}
          onZu={() => setWahl(undefined)}
          onWahl={(u, dauerhaft) => {
            void versuchen(() =>
              wahl.art === 'neu'
                ? uebungHinzufuegen(db, id, u, einst?.standardPauseSek ?? 120)
                : uebungTauschen(db, id, wahl.alt.id, u, dauerhaft),
            );
            setOffen(u.id);
            setWahl(undefined);
          }}
        />
      )}
    </>
  );
}

function UebungOffen(p: {
  tu: TrainingUebung;
  u: Uebung;
  heute: Satz[];
  letzte: Satz[];
  /** Alle Sätze dieser Übung aus anderen Trainings. */
  alle: Satz[];
  ort: Ort;
  aufwaermen: boolean;
  onStartKg: (kg: number | undefined) => void;
  onSpeichern: (s: NeuerSatz) => void;
  /** Die Pause für den noch nicht eingetragenen Satz ist schon gestartet. */
  pauseLief: boolean;
  onPause: (sek: number) => void;
  fertig: boolean;
  naechste?: string;
  onWeiter: () => void;
  onTauschen: () => void;
  onUeberspringen: () => void;
}) {
  const { tu, u, heute, letzte } = p;
  const vorgabe = naechsterSatz(u, tu, letzte, heute);
  const [nochEiner, setNochEiner] = useState(false);
  const anker = useRef<HTMLDivElement>(null);
  // Beim Wechsel der Übung klappt die alte zu; ohne das hier stünde man irgendwo in der Liste.
  useEffect(() => {
    const karte = anker.current?.closest('section');
    if (karte && (karte.getBoundingClientRect().top < 0 || karte.getBoundingClientRect().bottom > innerHeight)) {
      karte.scrollIntoView({ block: 'start' });
    }
  }, []);
  const letzteArbeit = letzte.filter((s) => !s.aufwaermen);
  const nochNichts = heute.length === 0 && !tu.uebersprungen;
  // Im leichten Wiedereinstieg ist Stillstand gewollt.
  const neuKg = nochNichts && tu.zielRir !== 3 ? neuAnlaufen(u, p.alle) : undefined;
  const warm = nochNichts && p.aufwaermen ? aufwaermSaetze(u, vorgabe.gewichtKg, tu.pauseSek) : [];
  return (
    <>
      <div ref={anker} />
      <p className="leise">Ziel: {zielText(tu, u)} · Pause {uhrzeit(tu.pauseSek)}</p>
      <p className="leise">Letztes Mal: {letzteArbeit.length ? letzteArbeit.map((s) => satzText(s, u)).join(', ') : 'noch nichts'}</p>
      {tu.startKg == null && <p className="vorschlag">{naechsterVorschlag(u, tu, letzte).text}</p>}
      {neuKg != null && (
        <div className="tipp">
          {tu.startKg == null
            ? <p>Seit 4 Trainings kein Fortschritt. Oft hilft es, mit {fmtKg(neuKg)} kg (etwa 10 % leichter) neu anzulaufen.</p>
            : <p>Heute leichter mit {fmtKg(tu.startKg)} kg, dafür sauber und mit mehr Wiederholungen.</p>}
          <button type="button" className="chip" onClick={() => p.onStartKg(tu.startKg == null ? neuKg : undefined)}>
            {tu.startKg == null ? `Heute ${fmtKg(neuKg)} kg nehmen` : 'Doch wie gewohnt'}
          </button>
        </div>
      )}
      {warm.length > 0 && <p className="leise">Zum Aufwärmen: {warm.map((s) => `${fmtKg(s.gewichtKg)} kg × ${s.wdh}`).join(', dann ')}</p>}
      <SatzListe saetze={heute} uebung={u} rekorde={rekorde(u, p.alle, heute)} />
      {p.fertig && !tu.uebersprungen && !nochEiner && (
        <div className="knoepfe">
          <button type="button" className="knopf" onClick={p.onWeiter}>{p.naechste ? `Weiter: ${p.naechste}` : 'Training beenden'}</button>
          <button type="button" className="knopf zweit" onClick={() => setNochEiner(true)}>+ Noch ein Satz</button>
        </div>
      )}
      {!tu.uebersprungen && (!p.fertig || nochEiner) && (
        <SatzEingabe
          key={`${heute.length}-${heute.at(-1)?.id}-${vorgabe.gewichtKg}-${vorgabe.wdh}-${vorgabe.seite}`}
          uebung={u}
          start={vorgabe}
          knopf="Satz speichern"
          pause={{ sek: tu.pauseSek, gestartet: p.pauseLief, onStart: p.onPause }}
          onSpeichern={(s) => {
            setNochEiner(false);
            p.onSpeichern(s);
          }}
        />
      )}
      {u.video && (
        <a className="knopf zweit klein video" href={u.video} target="_blank" rel="noreferrer">▶ Video ansehen</a>
      )}
      {u.hinweis && (
        <details>
          <summary className="leise">So geht’s ▾</summary>
          <UebungBild id={u.id} name={u.name} />
          <p>{u.hinweis}</p>
        </details>
      )}
      <GeraeteNotiz u={u} />
      {u.schrittKg > 0 && !(p.ort === 'zuhause' && u.geraet === 'kurzhantel') && <Gewichtsstufen key={u.id} u={u} />}
      <div className="reihe">
        <button type="button" className="knopf zweit klein" onClick={p.onTauschen}>Tauschen</button>
        <button type="button" className="knopf zweit klein" onClick={p.onUeberspringen}>{tu.uebersprungen ? 'Doch machen' : 'Überspringen'}</button>
      </div>
    </>
  );
}

/** Merkt sich Einstellungen am Gerät dauerhaft bei der Übung. */
function GeraeteNotiz({ u }: { u: Uebung }) {
  const [text, setText] = useState(u.notiz ?? '');
  const speichern = (t: string) => {
    setText(t);
    void db.uebungen.update(u.id, { notiz: t.trim() || undefined });
  };
  return (
    <label className="feld">
      Meine Einstellung (z. B. Sitz 4)
      <input value={text} maxLength={80} autoComplete="off" onChange={(e) => speichern(e.target.value)} />
    </label>
  );
}

/** Welche Gewichte es am eigenen Gerät gibt: gleichmäßiger Schritt oder eigene Liste. */
function Gewichtsstufen({ u }: { u: Uebung }) {
  const [text, setText] = useState((u.stufen ?? []).map((s) => fmtKg(s)).join(' '));
  const teile = text.replace(/;/g, ' ').split(/\s+/).filter(Boolean);
  const zahlen = teile.map((t) => zahlLesen(t.replace(/,$/, '')));
  const gut = zahlen.every((z) => z != null && z > 0 && z <= 1000) && zahlen.length !== 1;
  return (
    <details>
      <summary className="leise">Gewichte am Gerät: {u.stufen?.length ? `${u.stufen.length} Stufen` : `${fmtKg(u.schrittKg)}-kg-Schritte`} ▾</summary>
      <label className="feld">
        Schritt
        <select className="auswahl" value={u.schrittKg} onChange={(e) => void db.uebungen.update(u.id, { schrittKg: Number(e.target.value) })}>
          {[...new Set([1, 1.25, 2, 2.5, 5, 7, 10, u.schrittKg])].sort((a, b) => a - b).map((s) => <option key={s} value={s}>{fmtKg(s)} kg</option>)}
        </select>
      </label>
      <label className="feld">
        Oder alle Gewichte mit Leerzeichen (z. B. 7 14 21 28)
        <input
          inputMode="text"
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => gut && void db.uebungen.update(u.id, { stufen: zahlen.length ? [...new Set(zahlen as number[])].sort((a, b) => a - b) : undefined })}
        />
      </label>
      {!gut && <p className="warnung">Bitte mindestens 2 Zahlen mit Leerzeichen dazwischen.</p>}
    </details>
  );
}

function Abschluss(p: {
  training: Training;
  anzahlSaetze: number;
  onZu: () => void;
  versuchen: (tun: () => Promise<void>) => Promise<boolean>;
  fehler: string;
}) {
  const [beschwerden, setBeschwerden] = useState(p.training.beschwerden ?? '');
  const [notiz, setNotiz] = useState(p.training.notiz ?? '');
  const id = p.training.id!;
  useZurueckTaste(p.onZu);
  return (
    <>
      <h1>Training beenden</h1>
      {p.fehler && <p className="warnung" role="alert">{p.fehler}</p>}
      <div className="karte">
        <strong>{p.training.name}</strong>
        <p className="leise">{p.anzahlSaetze} Sätze in {dauerMinuten(p.training)} Min.</p>
        <label className="feld">
          Beschwerden heute? (z. B. Rücken, Schulter)
          <input value={beschwerden} onChange={(e) => setBeschwerden(e.target.value)} />
        </label>
        <label className="feld">
          Notiz
          <textarea rows={3} value={notiz} onChange={(e) => setNotiz(e.target.value)} />
        </label>
        <div className="knoepfe">
          <button
            type="button"
            className="knopf"
            disabled={p.anzahlSaetze === 0}
            onClick={() => void p.versuchen(() => trainingBeenden(db, id, { beschwerden, notiz }))}
          >
            Training speichern
          </button>
          <button type="button" className="knopf zweit" onClick={p.onZu}>Weiter trainieren</button>
          <button
            type="button"
            className="knopf gefahr"
            onClick={() => {
              if (p.anzahlSaetze === 0 || confirm('Dieses Training mit allen Sätzen löschen?')) void p.versuchen(() => trainingLoeschen(db, id));
            }}
          >
            Training verwerfen
          </button>
        </div>
      </div>
    </>
  );
}

function useMinute(): Date {
  const [jetzt, setJetzt] = useState(() => new Date());
  useEffect(() => {
    const uhr = setInterval(() => setJetzt(new Date()), 20_000);
    return () => clearInterval(uhr);
  }, []);
  return jetzt;
}
