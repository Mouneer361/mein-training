import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { datumKurz, tagDatum, tagPlus } from '../domain/datum';
import { naehrziele } from '../domain/ernaehrung';
import { kcalZielAnpassen, summe, verbrauchSchaetzen } from '../domain/essen';
import { fmtKg } from '../domain/progression';
import { zahlLesen } from '../domain/training';
import type { Einstellungen, EssenEintrag, EssenVorlage, Ziel } from '../domain/types';
import { EssenNeu } from '../teile/EssenNeu';

type Werte = Omit<EssenVorlage, 'id'>;

/** Vorschläge, solange es keine eigenen Favoriten gibt (Werte aus dem BLS 4.0). */
const VORSCHLAEGE: Werte[] = [
  { name: 'Magerquark 250 g', kcal: 165, eiweissG: 29.5, kohlenhydrateG: 9.3, fettG: 0.5 },
  { name: 'Skyr 200 g', kcal: 128, eiweissG: 20.6, kohlenhydrateG: 6.4, fettG: 1.6 },
  { name: 'Körniger Frischkäse 200 g', kcal: 146, eiweissG: 23.6, kohlenhydrateG: 6, fettG: 2.4 },
  { name: 'Hähnchenbrust, gebraten 150 g', kcal: 216, eiweissG: 47.9, kohlenhydrateG: 0, fettG: 2.9 },
  { name: 'Thunfisch, Dose 150 g', kcal: 143, eiweissG: 34.4, kohlenhydrateG: 0, fettG: 0.6 },
  { name: '2 Eier', kcal: 162, eiweissG: 15.8, kohlenhydrateG: 0.4, fettG: 10.8 },
];

const werteVon = ({ name, kcal, eiweissG, kohlenhydrateG, fettG }: Werte | EssenEintrag): Werte => ({
  name, kcal, eiweissG, ...(kohlenhydrateG != null ? { kohlenhydrateG } : {}), ...(fettG != null ? { fettG } : {}),
});

export function Essen() {
  const heute = tagDatum();
  const [datum, setDatum] = useState(heute);
  const [neu, setNeu] = useState(false);
  const [offen, setOffen] = useState<number>();
  const daten = useLiveQuery(async () => ({
    liste: await db.essen.where('datum').equals(datum).toArray(),
    favoriten: await db.essenVorlagen.orderBy('name').toArray(),
    einst: await db.einstellungen.get('ich'),
  }), [datum]);
  if (!daten) return <p className="leise">Lädt …</p>;
  const { liste, favoriten, einst } = daten;
  const s = summe(liste);
  const eintragen = (w: Werte) => db.essen.add({ datum, ...werteVon(w) });
  const schnell = favoriten.length ? favoriten : VORSCHLAEGE;

  return (
    <>
      <h1>Essen</h1>
      <div className="zeile wechsel">
        <button type="button" className="chip" aria-label="Tag davor" onClick={() => setDatum(tagPlus(datum, -1))}>‹</button>
        <strong>{datum === heute ? 'Heute' : datum === tagPlus(heute, -1) ? 'Gestern' : datumKurz(datum)}</strong>
        <button type="button" className="chip" aria-label="Tag danach" disabled={datum >= heute} onClick={() => setDatum(tagPlus(datum, 1))}>›</button>
      </div>

      <div className="karte">
        <Stand name="Eiweiß" ist={s.eiweissG} ziel={einst?.eiweissZielG} einheit="g" />
        {einst?.kcalAn
          ? <Stand name="Kalorien" ist={s.kcal} ziel={einst.kcalZiel} einheit="kcal" />
          : s.kcal > 0 && <p className="leise">Etwa {s.kcal.toLocaleString('de-DE')} kcal</p>}
      </div>

      <div className="karte">
        <strong>{favoriten.length ? 'Favoriten' : 'Schnell eintragen'}</strong>
        <div className="chips">
          {schnell.map((v) => <button key={v.name} type="button" className="chip" onClick={() => void eintragen(v)}>+ {v.name}</button>)}
        </div>
        {!favoriten.length && <p className="leise">Eigene Favoriten: Eintrag unten antippen und „Als Favorit merken“.</p>}
        <div className="knoepfe"><button type="button" className="knopf" onClick={() => setNeu(true)}>+ Anderes Essen</button></div>
      </div>

      {liste.length > 0 && (
        <div className="karte">
          <strong>Eingetragen</strong>
          <ul className="saetze">
            {liste.map((e) => (
              <li key={e.id}>
                <button type="button" className="aufklapp" aria-expanded={offen === e.id} onClick={() => setOffen(offen === e.id ? undefined : e.id)}>
                  <span>{e.name}</span>
                  <span className="leise ziel">{fmtKg(e.eiweissG)} g · {e.kcal} kcal</span>
                </button>
                {offen === e.id && (
                  <div className="reihe bearbeiten">
                    {!favoriten.some((f) => f.name === e.name) && (
                      <button type="button" className="knopf zweit klein" onClick={() => void db.essenVorlagen.add(werteVon(e))}>Als Favorit merken</button>
                    )}
                    <button type="button" className="knopf gefahr klein" onClick={() => void db.essen.delete(e.id!)}>Löschen</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {favoriten.length > 0 && (
        <details className="karte">
          <summary><strong>Favoriten aufräumen</strong></summary>
          <ul className="liste">
            {favoriten.map((f) => (
              <li key={f.id}>
                <span>{f.name}</span>
                <button type="button" className="chip" aria-label={`${f.name} aus den Favoriten löschen`} onClick={() => confirm(`„${f.name}“ aus den Favoriten löschen?`) && void db.essenVorlagen.delete(f.id!)}>✕</button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {einst && <Ziele key={`${einst.eiweissZielG}-${einst.kcalZiel}`} einst={einst} />}
      {neu && <EssenNeu onZu={() => setNeu(false)} onFertig={(w, favorit) => {
        void eintragen(w);
        if (favorit && !favoriten.some((f) => f.name === w.name)) void db.essenVorlagen.add(w);
        setNeu(false);
      }} />}
    </>
  );
}

function Stand({ name, ist, ziel, einheit }: { name: string; ist: number; ziel?: number; einheit: string }) {
  const rest = ziel ? ziel - Math.round(ist) : 0;
  return (
    <div className="stand">
      <div className="zeile"><span>{name}</span><span><span className="gross">{Math.round(ist).toLocaleString('de-DE')}</span> <span className="leise">{ziel ? `von ${ziel.toLocaleString('de-DE')} ` : ''}{einheit}</span></span></div>
      {ziel ? (
        <>
          <div className="bahn voll" aria-hidden="true"><i style={{ width: `${Math.min(100, (ist / ziel) * 100)}%` }} /></div>
          <p className="leise">{rest > 0 ? `Noch ${rest.toLocaleString('de-DE')} ${einheit}` : 'Ziel erreicht ✓'}</p>
        </>
      ) : <p className="leise">Unten kannst du dein Ziel berechnen lassen.</p>}
    </div>
  );
}

function Ziele({ einst }: { einst: Einstellungen }) {
  const [groesse, setGroesse] = useState(String(einst.groesseCm ?? ''));
  const [jahr, setJahr] = useState(String(einst.geburtsjahr ?? ''));
  const [eiweiss, setEiweiss] = useState(String(einst.eiweissZielG ?? ''));
  const [kcal, setKcal] = useState(String(einst.kcalZiel ?? ''));
  const daten = useLiveQuery(async () => ({
    koerper: await db.koerper.orderBy('datum').toArray(),
    essen: await db.essen.where('datum').above(tagPlus(tagDatum(), -22)).toArray(),
  }), []);
  const gewicht = daten?.koerper.findLast((k) => k.gewichtKg != null)?.gewichtKg;
  const g = zahlLesen(groesse), j = zahlLesen(jahr), e = zahlLesen(eiweiss), k = zahlLesen(kcal);
  const alter = j == null ? undefined : new Date().getFullYear() - j;
  const moeglich = gewicht != null && g != null && g >= 120 && g <= 230 && alter != null && alter >= 18 && alter <= 100;
  const setzen = (w: Partial<Einstellungen>) => void db.einstellungen.update('ich', w);
  const verbrauch = einst.kcalAn && daten ? verbrauchSchaetzen(daten.koerper, daten.essen, tagDatum()) : undefined;
  const neuesZiel = verbrauch && einst.kcalZiel ? kcalZielAnpassen(verbrauch, einst.ziel, einst.kcalZiel) : undefined;
  return (
    <details className="karte" open={!einst.eiweissZielG}>
      <summary><strong>Meine Ziele</strong></summary>
      <label className="feld">
        Ziel
        <select className="auswahl" value={einst.ziel} onChange={(x) => setzen({ ziel: x.target.value as Ziel })}>
          <option value="abnehmen">Fett verlieren</option>
          <option value="halten">Gewicht halten</option>
          <option value="aufbauen">Muskeln aufbauen</option>
        </select>
      </label>
      <div className="zahlen">
        <label className="feld">Größe (cm)<input inputMode="numeric" autoComplete="off" value={groesse} onChange={(x) => setGroesse(x.target.value)} /></label>
        <label className="feld">Geburtsjahr<input inputMode="numeric" autoComplete="off" value={jahr} onChange={(x) => setJahr(x.target.value)} /></label>
      </div>
      <p className="leise">{gewicht == null ? 'Trag zuerst dein Gewicht unter „Heute“ oder „Fortschritt“ ein.' : `Gewicht: ${fmtKg(gewicht)} kg`}</p>
      <div className="knoepfe">
        <button
          type="button"
          className="knopf zweit"
          disabled={!moeglich}
          onClick={() => {
            const z = naehrziele({ gewichtKg: gewicht!, groesseCm: g!, alter: alter!, trainingstage: 4 }, einst.ziel);
            setzen({ groesseCm: g, geburtsjahr: j, eiweissZielG: z.eiweissG, kcalZiel: z.kcal });
          }}
        >
          Ziele berechnen
        </button>
      </div>
      <div className="zahlen">
        <label className="feld">Eiweiß (g)<input inputMode="numeric" autoComplete="off" value={eiweiss} onChange={(x) => setEiweiss(x.target.value)} onBlur={() => (eiweiss === '' || (e != null && e >= 30 && e <= 400)) && setzen({ eiweissZielG: e })} /></label>
        {einst.kcalAn && <label className="feld">Kalorien<input inputMode="numeric" autoComplete="off" value={kcal} onChange={(x) => setKcal(x.target.value)} onBlur={() => (kcal === '' || (k != null && k >= 1200 && k <= 6000)) && setzen({ kcalZiel: k })} /></label>}
      </div>
      <label className="haken">
        <input type="checkbox" checked={!!einst.kcalAn} onChange={(x) => setzen({ kcalAn: x.target.checked })} />
        Auch Kalorien mit Ziel anzeigen (freiwillig)
      </label>
      {verbrauch != null && neuesZiel != null && neuesZiel !== einst.kcalZiel && (
        <div className="tipp">
          <p>Nach deinem Gewichtsverlauf verbrauchst du etwa {verbrauch.toLocaleString('de-DE')} kcal am Tag. Passendes Ziel: {neuesZiel.toLocaleString('de-DE')} kcal.</p>
          <button type="button" className="chip" onClick={() => setzen({ kcalZiel: neuesZiel })}>Übernehmen</button>
        </div>
      )}
      {einst.kcalAn && verbrauch == null && <p className="leise">Nach 2 bis 3 Wochen mit Gewicht und Essen prüft die App, ob das Kalorienziel zu dir passt.</p>}
    </details>
  );
}
