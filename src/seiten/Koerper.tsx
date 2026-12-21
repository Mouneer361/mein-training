import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { koerperWertLoeschen } from '../db/koerper';
import { datumKurz, tagDatum, tageZwischen } from '../domain/datum';
import { gewichtsSchnitt } from '../domain/ernaehrung';
import { fmtKg } from '../domain/progression';
import { Fotos } from '../teile/Fotos';
import { GewichtFelder, LaufFelder } from '../teile/KoerperFelder';
import { Kurve } from '../teile/Kurve';

const zeit = (datum: string) => Date.parse(`${datum}T12:00:00`);
const BAUCH_TAGE = 14;

export function Koerper() {
  const daten = useLiveQuery(async () => ({
    koerper: await db.koerper.orderBy('datum').toArray(),
    laufen: await db.laufen.orderBy('datum').reverse().limit(10).toArray(),
  }), []);
  if (!daten) return <p className="leise">Lädt …</p>;
  const gewogen = daten.koerper.filter((k) => k.gewichtKg != null);
  const gemessen = daten.koerper.filter((k) => k.bauchCm != null);
  const letzterBauch = gemessen.at(-1);
  const bauchFaellig = !letzterBauch || tageZwischen(letzterBauch.datum, tagDatum()) >= BAUCH_TAGE;
  return (
    <>
      <div className="karte">
        <strong>Eintragen</strong>
        <GewichtFelder mitBauch />
        <p className="leise">Am besten morgens nüchtern wiegen. {bauchFaellig ? 'Der Bauch ist mal wieder dran: auf Nabelhöhe, locker ausgeatmet.' : 'Bauch reicht alle 2 Wochen.'}</p>
      </div>
      {gewogen.length > 0 && (
        <div className="karte">
          <strong>Gewicht</strong>
          <p className="leise">Linie: 7-Tage-Schnitt in kg. Punkte: einzelne Tage. Es zählt die Linie.</p>
          <Kurve
            name="Gewicht"
            roh={gewogen.map((k) => ({ x: zeit(k.datum), y: k.gewichtKg! }))}
            punkte={gewogen.map((k) => {
              const y = Math.round(gewichtsSchnitt(gewogen, k.datum)! * 10) / 10;
              return { x: zeit(k.datum), y, tag: datumKurz(k.datum), text: `${fmtKg(y)} kg` };
            })}
          />
        </div>
      )}
      {gemessen.length > 0 && (
        <div className="karte">
          <strong>Bauchumfang</strong>
          <p className="leise">in cm</p>
          <Kurve name="Bauchumfang" punkte={gemessen.map((k) => ({ x: zeit(k.datum), y: k.bauchCm!, tag: datumKurz(k.datum), text: `${fmtKg(k.bauchCm!)} cm` }))} />
        </div>
      )}
      <div className="karte">
        <strong>Laufpad</strong>
        <LaufFelder />
        <Zeilen zeilen={daten.laufen.map((l) => ({
          key: l.id!, tag: l.datum,
          text: [l.minuten != null && `${l.minuten} Min.`, l.schritte != null && `${l.schritte.toLocaleString('de-DE')} Schritte`].filter(Boolean).join(', '),
          weg: () => db.laufen.delete(l.id!),
        }))} />
      </div>
      {daten.koerper.length > 0 && (
        <details className="karte">
          <summary><strong>Letzte Einträge korrigieren</strong></summary>
          <Zeilen zeilen={daten.koerper.slice(-14).toReversed().flatMap((k) => [
            ...(k.gewichtKg != null ? [{ key: `g${k.id}`, tag: k.datum, text: `${fmtKg(k.gewichtKg)} kg`, weg: () => koerperWertLoeschen(db, k.id!, 'gewichtKg') }] : []),
            ...(k.bauchCm != null ? [{ key: `b${k.id}`, tag: k.datum, text: `Bauch ${fmtKg(k.bauchCm)} cm`, weg: () => koerperWertLoeschen(db, k.id!, 'bauchCm') }] : []),
          ])} />
          <p className="leise">Für eine Korrektur den Wert oben mit demselben Tag neu eintragen.</p>
        </details>
      )}
      <Fotos />
    </>
  );
}

function Zeilen({ zeilen }: { zeilen: { key: string | number; tag: string; text: string; weg: () => Promise<unknown> }[] }) {
  return (
    <ul className="liste">
      {zeilen.map((z) => (
        <li key={z.key}>
          <span className="leise">{datumKurz(z.tag)}</span>
          <span className="mitte-rest">{z.text}</span>
          <button type="button" className="chip" aria-label={`${z.text} vom ${datumKurz(z.tag)} löschen`} onClick={() => confirm(`„${z.text}“ löschen?`) && void z.weg()}>✕</button>
        </li>
      ))}
    </ul>
  );
}
