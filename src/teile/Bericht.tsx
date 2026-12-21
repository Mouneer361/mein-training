import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { einheiten, type Einheit } from '../domain/auswertung';
import { berichtText, planLesen } from '../domain/bericht';
import { tagDatum, tagPlus } from '../domain/datum';
import { zielText } from '../domain/progression';
import { wochenStart } from '../domain/training';
import type { Plan } from '../domain/types';
import { useZurueckTaste } from '../geraet/hooks';
import { useWochenDaten } from '../seiten/Fortschritt';

export function Bericht({ onZu }: { onZu: () => void }) {
  // Anfang der Woche gibt es noch nichts zu berichten, dann zählt die letzte.
  const [letzte, setLetzte] = useState(() => [1, 2].includes(new Date().getDay()));
  const [mitKoerper, setMitKoerper] = useState(false);
  const [mitBeschwerden, setMitBeschwerden] = useState(false);
  const [meldung, setMeldung] = useState('');
  useZurueckTaste(onZu);
  const montag = wochenStart(new Date());
  if (letzte) montag.setDate(montag.getDate() - 7);
  const von = tagDatum(montag);
  const daten = useWochenDaten(montag);
  const plan = useLiveQuery(async () => {
    const id = (await db.einstellungen.get('ich'))?.aktiverPlanId;
    return id ? db.plaene.get(id) : undefined;
  }, []);

  let text = '';
  if (daten) {
    const verlauf = new Map<string, Einheit[]>();
    for (const u of daten.uebungen) {
      const liste = einheiten(u, daten.saetze.filter((s) => s.uebungId === u.id)).filter((e) => tagDatum(new Date(e.zeit)) <= tagPlus(von, 6));
      if (liste.length) verlauf.set(u.id, liste);
    }
    const beschwerden = daten.trainings.filter((t) => tagDatum(new Date(t.start)) >= von && tagDatum(new Date(t.start)) <= tagPlus(von, 6)).map((t) => t.beschwerden).filter((b): b is string => !!b);
    text = berichtText({ woche: daten.blick, montag: von, plan, uebungen: daten.uebungen, verlauf, mitKoerper, beschwerden: mitBeschwerden ? beschwerden : undefined });
  }

  async function kopieren() {
    try {
      await navigator.clipboard.writeText(text);
      setMeldung('Kopiert. Füge es im Claude-Chat ein.');
    } catch {
      setMeldung('Kopieren ging nicht. Markiere den Text unten und kopiere ihn von Hand.');
    }
  }
  async function teilen() {
    if (!navigator.share) return kopieren();
    try {
      await navigator.share({ text });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) await kopieren();
    }
  }

  return (
    <div className="ueberlagerung" role="dialog" aria-modal="true" aria-label="Wochenbericht">
      <div className="kopf"><h1>Wochenbericht</h1><button type="button" className="knopf zweit klein" onClick={onZu}>Zurück</button></div>
      <div className="chips" role="group" aria-label="Woche">
        <button type="button" className={`chip${letzte ? '' : ' aktiv'}`} aria-pressed={!letzte} onClick={() => setLetzte(false)}>Diese Woche</button>
        <button type="button" className={`chip${letzte ? ' aktiv' : ''}`} aria-pressed={letzte} onClick={() => setLetzte(true)}>Letzte Woche</button>
      </div>
      <label className="haken"><input type="checkbox" checked={mitKoerper} onChange={(e) => setMitKoerper(e.target.checked)} />Körpergewicht mitschicken</label>
      <label className="haken"><input type="checkbox" checked={mitBeschwerden} onChange={(e) => setMitBeschwerden(e.target.checked)} />Beschwerden mitschicken</label>
      <p className="leise">Genau dieser Text geht an die App, die du auswählst. Dein Name steht nicht drin.</p>
      <div className="knoepfe">
        <button type="button" className="knopf" disabled={!text} onClick={() => void teilen()}>Teilen (z. B. an Claude)</button>
        <button type="button" className="knopf zweit" disabled={!text} onClick={() => void kopieren()}>Text kopieren</button>
      </div>
      {meldung && <p role="status">{meldung}</p>}
      <pre className="vorschau">{text}</pre>
    </div>
  );
}

export function PlanEinfuegen({ onZu }: { onZu: () => void }) {
  const [text, setText] = useState('');
  const [plan, setPlan] = useState<Plan>();
  const [fehler, setFehler] = useState('');
  const uebungen = useLiveQuery(() => db.uebungen.toArray(), []);
  useZurueckTaste(onZu);
  const nachId = new Map((uebungen ?? []).map((u) => [u.id, u]));

  function pruefen() {
    try {
      setPlan(planLesen(text, uebungen ?? [], `eigen-${Date.now()}`));
      setFehler('');
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Der Plan ist nicht lesbar.');
    }
  }
  async function uebernehmen() {
    if (!plan) return;
    await db.transaction('rw', db.plaene, db.einstellungen, async () => {
      await db.plaene.add(plan);
      await db.einstellungen.update('ich', { aktiverPlanId: plan.id });
    });
    onZu();
  }

  return (
    <div className="ueberlagerung" role="dialog" aria-modal="true" aria-label="Plan einfügen">
      <div className="kopf"><h1>Plan einfügen</h1><button type="button" className="knopf zweit klein" onClick={plan ? () => setPlan(undefined) : onZu}>Zurück</button></div>
      {!plan ? (
        <>
          <label className="feld">Antwort von Claude hier einfügen<textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} /></label>
          {fehler && <p className="warnung" role="alert">{fehler}</p>}
          <div className="knoepfe"><button type="button" className="knopf" disabled={!text.trim() || !uebungen} onClick={pruefen}>Plan ansehen</button></div>
        </>
      ) : (
        <>
          <p className="leise">Schau dir den Plan an. Er kommt als <strong>neuer</strong> Plan dazu, dein alter bleibt erhalten.</p>
          <h2>{plan.name}</h2>
          {plan.tage.map((t) => (
            <div key={t.id} className="karte">
              <strong>{t.name}</strong> <span className="leise">{t.ort === 'studio' ? 'Studio' : 'Zuhause'}</span>
              <ol className="liste">{t.uebungen.map((x) => <li key={x.uebungId}><span>{nachId.get(x.uebungId)?.name}</span><span className="leise ziel">{zielText(x, nachId.get(x.uebungId))}</span></li>)}</ol>
            </div>
          ))}
          <div className="knoepfe"><button type="button" className="knopf" onClick={() => void uebernehmen()}>Übernehmen und benutzen</button></div>
        </>
      )}
    </div>
  );
}
