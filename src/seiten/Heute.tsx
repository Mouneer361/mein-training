import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { fertigeTrainings, trainingStarten } from '../db/training';
import { zielText } from '../domain/progression';
import { naechsterTag, wochenStart } from '../domain/training';
import type { Plan, PlanTag, Uebung } from '../domain/types';
import { updateAnwenden, useUpdateBereit } from '../geraet/update';

const ZUHAUSE_PLAN = 'zuhause';
const SICHERUNG_TAGE = 14;

export function Heute() {
  const updateBereit = useUpdateBereit();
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
  const naechster = plan && naechsterTag(plan, fertig.find((t) => t.planId === plan.id)?.planTagId);

  const montag = wochenStart(new Date());
  const woche = fertig.filter((t) => new Date(t.start) >= montag);
  const imStudio = woche.filter((t) => t.ort === 'studio').length;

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
        <div className="karte"><p className="warnung">Bitte sichere deine Daten wieder: „Mehr“ → „Sicherung speichern“.</p></div>
      )}

      {plan && naechster && (
        <div className="karte naechste">
          <span className="leise">Als Nächstes</span>
          <div className="zeile">
            <h2>{naechster.name}</h2>
            <Ort tag={naechster} />
          </div>
          <Uebungen tag={naechster} nachId={nachId} />
          <div className="knoepfe"><Start plan={plan} tag={naechster} haupt /></div>
        </div>
      )}

      <p className="leise mitte">Diese Woche: {imStudio} × Studio, {woche.length - imStudio} × zu Hause</p>

      {plan?.tage.filter((t) => t.id !== naechster?.id).map((t) => <Tag key={t.id} plan={plan} tag={t} nachId={nachId} />)}
      {zuhause?.tage.map((t) => <Tag key={t.id} plan={zuhause} tag={t} nachId={nachId} />)}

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
      </div>
    </>
  );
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
