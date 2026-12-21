import { useState } from 'react';
import { PLAENE } from '../data/plaene';
import { db } from '../db/db';
import { geschaetzteMinuten } from '../domain/auswertung';
import { pauseFuer } from '../domain/pausen';
import type { Plan, PlanTag, PlanUebung, Uebung } from '../domain/types';
import { useZurueckTaste } from '../geraet/hooks';
import { UebungWahl } from './UebungWahl';

interface Props {
  plaene: Plan[];
  uebungen: Uebung[];
  startId?: string;
  aktivId?: string;
  onZu: () => void;
}

/** Sätze, Wiederholungen, Reihenfolge und Übungen eines Plans ändern. Jede Änderung wird sofort gespeichert. */
export function PlanBearbeiten({ plaene, uebungen, startId, aktivId, onZu }: Props) {
  const [planId, setPlanId] = useState(startId);
  const [tagId, setTagId] = useState<string>();
  const [dazu, setDazu] = useState(false);
  useZurueckTaste(onZu);
  const plan = plaene.find((p) => p.id === planId) ?? plaene[0];
  if (!plan) return null;
  const tag = plan.tage.find((t) => t.id === tagId) ?? plan.tage[0];
  const nachId = new Map(uebungen.map((u) => [u.id, u]));
  const vorlage = PLAENE.find((p) => p.id === plan.id);

  /** Liest den Plan frisch, damit schnelle Tipps hintereinander nichts überschreiben. */
  const aendern = (f: (l: PlanUebung[]) => PlanUebung[]) =>
    void db.plaene.where('id').equals(plan.id).modify((p: Plan) => {
      p.tage = p.tage.map((t): PlanTag => (t.id === tag.id ? { ...t, uebungen: f(t.uebungen) } : t));
    });
  const wert = (id: string, feld: 'saetze' | 'wdhMin' | 'wdhMax', plus: number) =>
    aendern((l) => l.map((x) => {
      if (x.uebungId !== id) return x;
      const n = { ...x, [feld]: Math.max(1, Math.min(feld === 'saetze' ? 8 : 600, x[feld] + plus)) };
      if (n.wdhMin > n.wdhMax) feld === 'wdhMin' ? (n.wdhMax = n.wdhMin) : (n.wdhMin = n.wdhMax);
      return n;
    }));
  const schieben = (i: number, um: number) =>
    aendern((l) => {
      const n = [...l];
      if (!n[i] || !n[i + um]) return l;
      [n[i], n[i + um]] = [n[i + um], n[i]];
      return n;
    });

  return (
    <div className="ueberlagerung" role="dialog" aria-modal="true" aria-label="Pläne ändern">
      <div className="kopf">
        <h1>Pläne ändern</h1>
        <button type="button" className="knopf zweit klein" onClick={onZu}>Fertig</button>
      </div>
      <select className="auswahl oben" aria-label="Plan" value={plan.id} onChange={(e) => { setPlanId(e.target.value); setTagId(undefined); }}>
        {plaene.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <div className="chips reiter" role="group" aria-label="Trainingstag">
        {plan.tage.map((t) => (
          <button key={t.id} type="button" className={`chip${t.id === tag.id ? ' aktiv' : ''}`} aria-pressed={t.id === tag.id} onClick={() => setTagId(t.id)}>{t.name}</button>
        ))}
      </div>
      <p className="leise">Etwa {geschaetzteMinuten(tag.uebungen, nachId, pauseFuer)} Minuten. Änderungen gelten ab dem nächsten Training.</p>
      {tag.uebungen.map((x, i) => {
        const u = nachId.get(x.uebungId);
        const name = u?.name ?? x.uebungId;
        const schritt = u?.art === 'zeit' ? 5 : 1;
        return (
          <section key={x.uebungId} className="karte">
            <strong>{name}</strong>
            <Stufe name={`Sätze${u?.einseitig ? ' je Seite' : ''}`} fuer={name} wert={x.saetze} aendern={(r) => wert(x.uebungId, 'saetze', r)} />
            <Stufe name={u?.art === 'zeit' ? 'Sekunden von' : 'Wdh. von'} fuer={name} wert={x.wdhMin} aendern={(r) => wert(x.uebungId, 'wdhMin', r * schritt)} />
            <Stufe name="bis" fuer={name} wert={x.wdhMax} aendern={(r) => wert(x.uebungId, 'wdhMax', r * schritt)} />
            <div className="reihe">
              <button type="button" className="chip" aria-label={`${name} nach oben`} disabled={i === 0} onClick={() => schieben(i, -1)}>↑</button>
              <button type="button" className="chip" aria-label={`${name} nach unten`} disabled={i === tag.uebungen.length - 1} onClick={() => schieben(i, 1)}>↓</button>
              <button
                type="button"
                className="knopf gefahr klein"
                disabled={tag.uebungen.length === 1}
                onClick={() => confirm(`${name} aus ${tag.name} entfernen?`) && aendern((l) => (l.length > 1 ? l.filter((y) => y.uebungId !== x.uebungId) : l))}
              >
                Entfernen
              </button>
            </div>
          </section>
        );
      })}
      <div className="knoepfe">
        <button type="button" className="knopf" disabled={tag.uebungen.length >= 15} onClick={() => setDazu(true)}>+ Übung hinzufügen</button>
        {vorlage && JSON.stringify(vorlage) !== JSON.stringify(plan) && (
          <button type="button" className="knopf zweit" onClick={() => confirm(`„${plan.name}“ auf den ursprünglichen Stand zurücksetzen?`) && void db.plaene.put(structuredClone(vorlage))}>
            Ursprünglichen Plan wiederherstellen
          </button>
        )}
        {!vorlage && plan.id !== aktivId && (
          <button type="button" className="knopf gefahr" onClick={() => confirm(`Plan „${plan.name}“ löschen? Deine Trainings bleiben.`) && void db.plaene.delete(plan.id).then(() => setPlanId(aktivId))}>
            Plan löschen
          </button>
        )}
      </div>
      {dazu && (
        <UebungWahl
          titel="Übung hinzufügen"
          uebungen={uebungen}
          ort={tag.ort}
          ausser={tag.uebungen.map((x) => x.uebungId)}
          onZu={() => setDazu(false)}
          onWahl={(u) => {
            const [wdhMin, wdhMax] = u.art === 'zeit' ? [30, 45] : [8, 12];
            aendern((l) => (l.some((x) => x.uebungId === u.id) ? l : [...l, { uebungId: u.id, saetze: 3, wdhMin, wdhMax, pauseSek: 90 }]));
            setDazu(false);
          }}
        />
      )}
    </div>
  );
}

const Stufe = ({ name, fuer, wert, aendern }: { name: string; fuer: string; wert: number; aendern: (richtung: 1 | -1) => void }) => (
  <div className="zeile stufe">
    <span className="leise">{name}</span>
    <span>
      <button type="button" className="chip" aria-label={`${fuer}: ${name} weniger`} onClick={() => aendern(-1)}>−</button>
      <strong>{wert}</strong>
      <button type="button" className="chip" aria-label={`${fuer}: ${name} mehr`} onClick={() => aendern(1)}>+</button>
    </span>
  </div>
);
