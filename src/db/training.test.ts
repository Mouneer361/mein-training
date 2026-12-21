import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { FitnessDB, stammdatenEinspielen } from './db';
import {
  fertigeTrainings, laufendesTraining, letzteEinheit, pauseStarten, satzSpeichern, trainingBeenden, trainingLoeschen, trainingStarten,
  trainingWiederOeffnen, uebungHinzufuegen, uebungTauschen,
} from './training';
import { UEBUNGEN } from '../data/uebungen';
import { PLAENE } from '../data/plaene';

let nr = 0;
async function neueDb() {
  const d = new FitnessDB(`training-${++nr}`);
  await stammdatenEinspielen(d, UEBUNGEN, PLAENE);
  return d;
}
const plan = PLAENE[0];
const tagA = plan.tage[0];
const satz = { gewichtKg: 40, wdh: 8, aufwaermen: false };
const nach = (id: string) => UEBUNGEN.find((u) => u.id === id)!;

describe('Training in der Datenbank', () => {
  it('startet nur ein Training gleichzeitig und übernimmt den Plan', async () => {
    const d = await neueDb();
    const id = await trainingStarten(d, plan, tagA);
    expect(await trainingStarten(d, plan, plan.tage[1])).toBe(id);
    const t = (await laufendesTraining(d))!;
    expect(t.name).toBe('Tag A');
    expect(t.uebungen!.length).toBe(tagA.uebungen.length);
    expect(t.uebungen![0].saetze).toBe(2); // Einstieg
  });

  it('nach 6 Trainings gelten die vollen Sätze', async () => {
    const d = await neueDb();
    for (let i = 0; i < 6; i++) await trainingBeenden(d, await trainingStarten(d, plan, tagA), {});
    await trainingStarten(d, plan, tagA);
    expect((await laufendesTraining(d))!.uebungen![0].saetze).toBe(3);
  });

  it('speichert Sätze sofort, zählt weiter und setzt die Pause', async () => {
    const d = await neueDb();
    const id = await trainingStarten(d, plan, tagA);
    await satzSpeichern(d, id, 'beinpresse', satz);
    await satzSpeichern(d, id, 'beinpresse', satz);
    expect((await d.saetze.toArray()).map((s) => s.nr)).toEqual([1, 2]);
    expect((await laufendesTraining(d))!.pause).toBeUndefined();
    await pauseStarten(d, id, 90, 'beinpresse', 2);
    const vorher = (await laufendesTraining(d))!.pause;
    await satzSpeichern(d, id, 'beinpresse', satz);
    expect((await laufendesTraining(d))!.pause).toEqual(vorher); // Eintragen startet die Pause nicht neu
    expect((await laufendesTraining(d))!.pause!.dauerSek).toBe(90);
    await trainingBeenden(d, id, { beschwerden: '  ', notiz: ' gut ' });
    const t = (await fertigeTrainings(d))[0];
    expect(t.pause).toBeUndefined();
    expect(t.beschwerden).toBeUndefined();
    expect(t.notiz).toBe('gut');
  });

  it('findet die letzte Einheit nach Datum und ohne das laufende Training', async () => {
    const d = await neueDb();
    const neu = await d.trainings.add({ start: '2026-12-20T10:00:00.000Z', ende: '2026-12-20T11:00:00.000Z', ort: 'studio' });
    const alt = await d.trainings.add({ start: '2026-12-10T10:00:00.000Z', ende: '2026-12-10T11:00:00.000Z', ort: 'studio' });
    await satzSpeichern(d, neu, 'beinpresse', { ...satz, gewichtKg: 100 });
    await satzSpeichern(d, alt, 'beinpresse', { ...satz, gewichtKg: 80 });
    const id = await trainingStarten(d, plan, tagA);
    await satzSpeichern(d, id, 'beinpresse', { ...satz, gewichtKg: 120 });
    expect((await letzteEinheit(d, 'beinpresse', id)).map((s) => s.gewichtKg)).toEqual([100]);
    expect(await letzteEinheit(d, 'plank', id)).toEqual([]);
  });

  it('tauscht Übungen nur heute oder dauerhaft', async () => {
    const d = await neueDb();
    const id = await trainingStarten(d, plan, tagA);
    await uebungTauschen(d, id, 'brustpresse-maschine', nach('butterfly-maschine'), false);
    expect((await laufendesTraining(d))!.uebungen![0].uebungId).toBe('butterfly-maschine');
    expect((await d.plaene.get(plan.id))!.tage[0].uebungen[0].uebungId).toBe('brustpresse-maschine');

    await satzSpeichern(d, id, 'latziehen-breit', satz);
    await uebungTauschen(d, id, 'latziehen-breit', nach('klimmzug'), true);
    const l = (await laufendesTraining(d))!.uebungen!;
    expect([l[1].uebungId, l[1].uebersprungen, l[2].uebungId]).toEqual(['latziehen-breit', true, 'klimmzug']);
    const imPlan = (await d.plaene.get(plan.id))!.tage[0].uebungen[1];
    expect([imPlan.uebungId, imPlan.saetze]).toEqual(['klimmzug', 3]);
  });

  it('öffnet ein beendetes Training wieder, aber nie zwei gleichzeitig', async () => {
    const d = await neueDb();
    const id = await trainingStarten(d, plan, tagA);
    await trainingBeenden(d, id, {});
    expect(await trainingWiederOeffnen(d, id)).toBe(true);
    expect((await laufendesTraining(d))!.id).toBe(id);
    await trainingBeenden(d, id, {});
    await trainingStarten(d, plan, tagA);
    expect(await trainingWiederOeffnen(d, id)).toBe(false);
  });

  it('fügt Übungen nicht doppelt hinzu und löscht Training samt Sätzen', async () => {
    const d = await neueDb();
    const id = await trainingStarten(d);
    await uebungHinzufuegen(d, id, nach('plank'), 60);
    await uebungHinzufuegen(d, id, nach('plank'), 60);
    expect((await laufendesTraining(d))!.uebungen!.length).toBe(1);
    await satzSpeichern(d, id, 'plank', { ...satz, gewichtKg: 0 });
    await trainingLoeschen(d, id);
    expect(await d.saetze.count()).toBe(0);
    expect(await laufendesTraining(d)).toBeUndefined();
  });
});
