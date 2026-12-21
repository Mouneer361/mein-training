import type { FitnessDB } from './db';
import { EINSTIEG_TRAININGS, eintragFuer, endeZeitpunkt, tagUebungen } from '../domain/training';
import type { Plan, PlanTag, Satz, Training, TrainingUebung, Uebung } from '../domain/types';

export type NeuerSatz = Pick<Satz, 'gewichtKg' | 'wdh' | 'aufwaermen' | 'seite' | 'rir'>;

export async function laufendesTraining(d: FitnessDB): Promise<Training | undefined> {
  return d.trainings.orderBy('start').reverse().filter((t) => !t.ende).first();
}

export async function fertigeTrainings(d: FitnessDB): Promise<Training[]> {
  return d.trainings.orderBy('start').reverse().filter((t) => !!t.ende).toArray();
}

/** Startet ein Training. Läuft schon eins, wird dieses weitergeführt. Ohne Plan: freies Training. */
export async function trainingStarten(d: FitnessDB, plan?: Plan, tag?: PlanTag): Promise<number> {
  return d.transaction('rw', d.trainings, d.einstellungen, async () => {
    const laeuft = await laufendesTraining(d);
    if (laeuft) return laeuft.id!;
    const fertig = await d.trainings.filter((t) => !!t.ende).count();
    const einst = await d.einstellungen.get('ich');
    const einstieg = !einst?.einstiegAus && fertig < EINSTIEG_TRAININGS;
    return d.trainings.add({
      name: tag?.name ?? 'Freies Training',
      start: new Date().toISOString(),
      ort: tag?.ort ?? 'studio',
      uebungen: tag ? tagUebungen(tag, einstieg) : [],
      ...(plan && tag ? { planId: plan.id, planTagId: tag.id } : {}),
    });
  });
}

/** Speichert einen Satz sofort. Eine laufende Pause bleibt unberührt. */
export async function satzSpeichern(
  d: FitnessDB,
  trainingId: number,
  uebungId: string,
  satz: NeuerSatz,
): Promise<void> {
  await d.transaction('rw', d.saetze, d.trainings, async () => {
    const vorher = await d.saetze.where({ uebungId, trainingId }).toArray();
    const training = await d.trainings.get(trainingId);
    if (!training) throw new Error('Das Training gibt es nicht mehr.');
    const nr = Math.max(0, ...vorher.map((s) => s.nr)) + 1;
    // Nachgetragene Sätze bekommen die Zeit des Trainings, nicht die von heute.
    await d.saetze.add({ ...satz, trainingId, uebungId, nr, zeit: training.ende ?? new Date().toISOString() });
  });
}

/** Satz gemacht: Die Pause startet sofort, eingetragen wird danach. */
export async function pauseStarten(d: FitnessDB, id: number, sek: number, uebungId: string, runde: number): Promise<void> {
  await d.trainings.update(id, {
    pause: { bis: Date.now() + sek * 1000, dauerSek: sek },
    satzFertig: { uebungId, runde },
  });
}

export async function trainingBeenden(
  d: FitnessDB,
  id: number,
  angaben: Pick<Training, 'beschwerden' | 'notiz'>,
  jetzt = new Date(),
): Promise<void> {
  await d.transaction('rw', d.saetze, d.trainings, async () => {
    const zeiten = (await d.saetze.where('trainingId').equals(id).toArray()).map((s) => s.zeit).sort();
    await d.trainings.update(id, {
      ende: endeZeitpunkt(jetzt, zeiten.at(-1)),
      pause: undefined,
      beschwerden: angaben.beschwerden?.trim() || undefined,
      notiz: angaben.notiz?.trim() || undefined,
    });
  });
}

/** Öffnet ein versehentlich beendetes Training wieder. false, wenn gerade ein anderes läuft. */
export async function trainingWiederOeffnen(d: FitnessDB, id: number): Promise<boolean> {
  return d.transaction('rw', d.trainings, async () => {
    if (await laufendesTraining(d)) return false;
    await d.trainings.update(id, { ende: undefined });
    return true;
  });
}

export async function trainingLoeschen(d: FitnessDB, id: number): Promise<void> {
  await d.transaction('rw', d.saetze, d.trainings, async () => {
    await d.saetze.where('trainingId').equals(id).delete();
    await d.trainings.delete(id);
  });
}

/** Sätze des letzten Trainings (nach Datum), in dem die Übung mit Arbeitssätzen vorkam. */
export async function letzteEinheit(d: FitnessDB, uebungId: string, ohneTrainingId?: number): Promise<Satz[]> {
  const alle = (await d.saetze.where('uebungId').equals(uebungId).toArray()).filter((s) => s.trainingId !== ohneTrainingId);
  const ids = [...new Set(alle.filter((s) => !s.aufwaermen).map((s) => s.trainingId))];
  const trainings = (await d.trainings.bulkGet(ids)).filter((t): t is Training => !!t);
  trainings.sort((a, b) => b.start.localeCompare(a.start));
  const id = trainings[0]?.id;
  return alle.filter((s) => s.trainingId === id).sort((a, b) => a.nr - b.nr);
}

async function listeAendern(
  d: FitnessDB,
  id: number,
  aendern: (liste: TrainingUebung[]) => TrainingUebung[],
): Promise<void> {
  const t = await d.trainings.get(id);
  if (t) await d.trainings.update(id, { uebungen: aendern([...(t.uebungen ?? [])]) });
}

export async function uebungHinzufuegen(d: FitnessDB, id: number, u: Uebung, pauseSek: number): Promise<void> {
  const [wdhMin, wdhMax] = u.art === 'zeit' ? [30, 45] : [8, 12];
  await d.transaction('rw', d.trainings, () =>
    listeAendern(d, id, (l) =>
      l.some((x) => x.uebungId === u.id) ? l : [...l, { uebungId: u.id, saetze: 3, wdhMin, wdhMax, pauseSek }],
    ),
  );
}

/** Anderes Startgewicht nur für dieses Training. */
export async function startGewichtSetzen(d: FitnessDB, id: number, uebungId: string, startKg: number | undefined): Promise<void> {
  await d.transaction('rw', d.trainings, () =>
    listeAendern(d, id, (l) => l.map((x) => (x.uebungId === uebungId ? { ...x, startKg } : x))),
  );
}

export async function ueberspringen(d: FitnessDB, id: number, uebungId: string, wert: boolean): Promise<void> {
  await d.transaction('rw', d.trainings, () =>
    listeAendern(d, id, (l) => l.map((x) => (x.uebungId === uebungId ? { ...x, uebersprungen: wert } : x))),
  );
}

/**
 * Tauscht eine Übung im laufenden Training. Schon eingetragene Sätze bleiben bei der alten
 * Übung stehen, die neue kommt dann direkt dahinter. `dauerhaft` ändert auch den Plan.
 */
export async function uebungTauschen(
  d: FitnessDB,
  id: number,
  altId: string,
  neu: Uebung,
  dauerhaft: boolean,
): Promise<void> {
  await d.transaction('rw', d.trainings, d.saetze, d.uebungen, d.plaene, async () => {
    const alt = await d.uebungen.get(altId);
    const hatSaetze = (await d.saetze.where({ uebungId: altId, trainingId: id }).count()) > 0;
    await listeAendern(d, id, (l) => {
      if (l.some((x) => x.uebungId === neu.id)) return l;
      return l.flatMap((x) => {
        if (x.uebungId !== altId) return [x];
        const ersatz = { ...eintragFuer(x, alt, neu), uebersprungen: false };
        return hatSaetze ? [{ ...x, uebersprungen: true }, ersatz] : [ersatz];
      });
    });
    const t = await d.trainings.get(id);
    const plan = dauerhaft && t?.planId ? await d.plaene.get(t.planId) : undefined;
    if (!plan) return;
    await d.plaene.put({
      ...plan,
      tage: plan.tage.map((tag) =>
        tag.id === t!.planTagId && !tag.uebungen.some((x) => x.uebungId === neu.id)
          ? { ...tag, uebungen: tag.uebungen.map((x) => (x.uebungId === altId ? eintragFuer(x, alt, neu) : x)) }
          : tag,
      ),
    });
  });
}
