import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { fertigeTrainings, trainingStarten } from '../db/training';
import { geschaetzteMinuten } from '../domain/auswertung';
import { pauseFuer } from '../domain/pausen';
import { zielText } from '../domain/progression';
import { EINSTIEG_TRAININGS, letzterTagId, naechsterTag, tagUebungen, wochenStart } from '../domain/training';
import type { Plan, PlanTag, Uebung } from '../domain/types';
import { sichern } from '../geraet/sichern';
import { GewichtFelder, LaufFelder } from '../teile/KoerperFelder';
import { PlanBearbeiten } from '../teile/PlanBearbeiten';
import { WochenText } from '../teile/WochenText';
import { useWochenDaten } from './Fortschritt';
import { updateAnwenden, useUpdateBereit } from '../geraet/update';

const ZUHAUSE_PLAN = 'zuhause';
const SICHERUNG_TAGE = 14;
const FRISCH_MS = 12 * 3600_000;

export function Heute() {
  const updateBereit = useUpdateBereit();
  const [meldung, setMeldung] = useState('');
  const [planOffen, setPlanOffen] = useState(false);
  const daten = useLiveQuery(async () => {
    const einst = await db.einstellungen.get('ich');
    const plaene = await db.plaene.toArray();
    const uebungen = await db.uebungen.toArray();
    const fertig = await fertigeTrainings(db);
    return { einst, plaene, uebungen, fertig };
  }, []);

  if (!daten) return <p className="leise">Lädt …</p>;
  const { einst, plaene, uebungen, fertig } = daten;
  const plan = plaene.find((p) => p.id === einst?.aktiverPlanId) ?? plaene[0];
  const zuhause = plan?.id === ZUHAUSE_PLAN ? undefined : plaene.find((p) => p.id === ZUHAUSE_PLAN);
  const nachId = new Map(uebungen.map((u) => [u.id, u]));
  const naechster = plan && naechsterTag(plan, letzterTagId(plan, fertig.find((t) => t.planId === plan.id), einst?.ausgelassen));
  const einstieg = !einst?.einstiegAus && fertig.length < EINSTIEG_TRAININGS;
  const minuten = (tag: PlanTag) => geschaetzteMinuten(tagUebungen(tag, einstieg), nachId, pauseFuer);
  const ausgelassen = plan && einst?.ausgelassen?.planId === plan.id && einst.ausgelassen.zeit > (fertig.find((t) => t.planId === plan.id)?.start ?? '');

  const montag = wochenStart(new Date());
  const woche = fertig.filter((t) => new Date(t.start) >= montag);
  const imStudio = woche.filter((t) => t.ort === 'studio').length;

  const letztes = fertig[0];
  const frisch = letztes && Date.now() - new Date(letztes.ende!).getTime() < FRISCH_MS && (einst?.letzteSicherung ?? '') < letztes.ende!;
  const seitSicherung = einst?.letzteSicherung ?? fertig.at(-1)?.start;
  const sicherungFaellig = !!seitSicherung && fertig.length > 0 && Date.now() - new Date(seitSicherung).getTime() > SICHERUNG_TAGE * 86400000;

  return (
    <>
      <h1>Heute</h1>
      {updateBereit && (
        <div className="karte">
          <strong>Neue Version bereit</strong>
          <div className="knoepfe"><button type="button" className="knopf zweit" onClick={updateAnwenden}>Jetzt aktualisieren</button></div>
        </div>
      )}
      {sicherungFaellig && (
        <div className="karte">
          <p className="warnung">{einst?.letzteSicherung ? `Letzte Sicherung vor ${Math.floor((Date.now() - new Date(einst.letzteSicherung).getTime()) / 86400000)} Tagen.` : 'Du hast deine Daten noch nie gesichert.'}</p>
          <div className="knoepfe"><button type="button" className="knopf" onClick={() => void sichern('teilen').then(setMeldung)}>Jetzt sichern</button></div>
        </div>
      )}
      {frisch && !sicherungFaellig && (
        <div className="karte">
          <strong>{letztes.name} geschafft 💪</strong>
          <p className="leise">Mit einem Tipp sichern, zum Beispiel in Google Drive.</p>
          <div className="knoepfe"><button type="button" className="knopf zweit" onClick={() => void sichern('teilen').then(setMeldung)}>Daten sichern</button></div>
        </div>
      )}
      {meldung && <p className="leise" role="status">{meldung}</p>}
      {new Date().getDay() === 0 && <Sonntag />}

      {plan && naechster && (
        <div className="karte naechste">
          <span className="leise">Als Nächstes</span>
          <div className="zeile">
            <h2>{naechster.name}</h2>
            <Ort tag={naechster} />
          </div>
          <p className="leise">Dauert etwa {minuten(naechster)} Minuten</p>
          <Uebungen tag={naechster} nachId={nachId} />
          <div className="knoepfe"><Start plan={plan} tag={naechster} haupt /></div>
          <div className="reihe">
            {plan.tage.length > 1 && (
              <button
                type="button"
                className="knopf zweit klein"
                onClick={() => void db.einstellungen.update('ich', { ausgelassen: { planId: plan.id, tagId: naechster.id, zeit: new Date().toISOString() } })}
              >
                {naechster.name} auslassen
              </button>
            )}
            {ausgelassen && <button type="button" className="knopf zweit klein" onClick={() => void db.einstellungen.update('ich', { ausgelassen: undefined })}>Auslassen zurücknehmen</button>}
          </div>
        </div>
      )}

      <p className="leise mitte">Diese Woche: {imStudio} × Studio, {woche.length - imStudio} × zu Hause</p>

      {plan?.tage.filter((t) => t.id !== naechster?.id).map((t) => <Tag key={t.id} plan={plan} tag={t} nachId={nachId} />)}
      {zuhause?.tage.map((t) => <Tag key={t.id} plan={zuhause} tag={t} nachId={nachId} />)}

      <details className="karte">
        <summary><strong>Gewicht oder Laufpad eintragen</strong></summary>
        <GewichtFelder />
        <LaufFelder />
      </details>

      <div className="knoepfe">
        <button type="button" className="knopf zweit" onClick={() => void trainingStarten(db)}>Freies Training starten</button>
      </div>

      <div className="karte abstand">
        <label htmlFor="plan"><strong>Mein Plan</strong></label>
        <select
          id="plan"
          className="auswahl"
          value={plan?.id ?? ''}
          onChange={(e) => void db.einstellungen.update('ich', { aktiverPlanId: e.target.value })}
        >
          {plaene.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {plan?.beschreibung && <p className="leise">{plan.beschreibung}</p>}
        <div className="knoepfe"><button type="button" className="knopf zweit" onClick={() => setPlanOffen(true)}>Pläne ändern</button></div>
      </div>
      {planOffen && <PlanBearbeiten plaene={plaene} uebungen={uebungen} startId={plan?.id} aktivId={plan?.id} onZu={() => setPlanOffen(false)} />}
    </>
  );
}

function Sonntag() {
  const daten = useWochenDaten(wochenStart(new Date()));
  return daten ? <div className="karte"><strong>Deine Woche</strong><WochenText blick={daten.blick} /></div> : null;
}

interface TagProps {
  plan: Plan;
  tag: PlanTag;
  nachId: Map<string, Uebung>;
}

function Tag({ plan, tag, nachId }: TagProps) {
  return (
    <details className="karte">
      <summary>
        <strong>{tag.name}</strong>
        <Ort tag={tag} />
      </summary>
      <Uebungen tag={tag} nachId={nachId} />
      <div className="knoepfe"><Start plan={plan} tag={tag} /></div>
    </details>
  );
}

const Ort = ({ tag }: { tag: PlanTag }) => <span className="marke">{tag.ort === 'studio' ? 'Studio' : 'Zuhause'}</span>;

const Start = ({ plan, tag, haupt }: { plan: Plan; tag: PlanTag; haupt?: boolean }) => (
  <button type="button" className={`knopf${haupt ? '' : ' zweit'}`} onClick={() => void trainingStarten(db, plan, tag)}>
    {tag.name} starten
  </button>
);

function Uebungen({ tag, nachId }: { tag: PlanTag; nachId: Map<string, Uebung> }) {
  return (
    <ol className="liste">
      {tag.uebungen.map((pu) => (
        <li key={pu.uebungId}>
          <span>{nachId.get(pu.uebungId)?.name ?? pu.uebungId}</span>
          <span className="leise ziel">{zielText(pu, nachId.get(pu.uebungId))}</span>
        </li>
      ))}
    </ol>
  );
}
