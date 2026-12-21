import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { FitnessDB, stammdatenEinspielen } from './db';
import { sicherungEinspielen, sicherungErstellen, sicherungPruefen, sicherungsDateiname } from './sicherung';
import { UEBUNGEN } from '../data/uebungen';
import { PLAENE } from '../data/plaene';

let nr = 0;
const neueDb = () => new FitnessDB(`test-${++nr}`);

describe('Stammdaten', () => {
  it('haben eindeutige Übungs-IDs und vollständige Angaben', () => {
    const ids = UEBUNGEN.map((u) => u.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const u of UEBUNGEN) {
      expect(u.id).toMatch(/^[a-z0-9-]+$/);
      expect(u.name.length).toBeGreaterThan(2);
      expect(u.orte.length).toBeGreaterThan(0);
      // Zeit-Übungen dürfen ein Gewicht haben (z. B. Koffertragen).
      expect(u.schrittKg).toBeGreaterThanOrEqual(0);
    }
    expect(UEBUNGEN.length).toBeGreaterThanOrEqual(60);
  });

  it('Pläne verweisen nur auf vorhandene Übungen und passende Orte', () => {
    const nachId = new Map(UEBUNGEN.map((u) => [u.id, u]));
    const tagIds = PLAENE.flatMap((p) => p.tage.map((t) => t.id));
    expect(new Set(tagIds).size).toBe(tagIds.length);
    for (const p of PLAENE) {
      for (const t of p.tage) {
        expect(t.uebungen.length).toBeGreaterThan(0);
        for (const pu of t.uebungen) {
          const u = nachId.get(pu.uebungId);
          expect(u, `${t.id}: ${pu.uebungId}`).toBeDefined();
          expect(u!.orte, `${t.id}: ${pu.uebungId} am Ort ${t.ort}`).toContain(t.ort);
          expect(pu.wdhMin).toBeLessThanOrEqual(pu.wdhMax);
          expect(pu.saetze).toBeGreaterThan(0);
          expect(/Pro Seite/.test(pu.notiz ?? ''), `${t.id}: ${pu.uebungId} einseitig`).toBe(u!.einseitig);
        }
      }
    }
  });

  it('Hauptplan: jeder Tag beginnt mit Brust', () => {
    const nachId = new Map(UEBUNGEN.map((u) => [u.id, u]));
    const plan = PLAENE.find((p) => p.id === 'gk3-brust');
    expect(plan).toBeDefined();
    for (const t of plan!.tage) {
      expect(nachId.get(t.uebungen[0].uebungId)!.hauptmuskel).toBe('brust');
    }
  });
});

describe('Datenbank', () => {
  it('spielt Stammdaten ein, ohne Eigenes zu überschreiben', async () => {
    const d = neueDb();
    await stammdatenEinspielen(d, UEBUNGEN, PLAENE);
    expect(await d.uebungen.count()).toBe(UEBUNGEN.length);
    expect((await d.einstellungen.get('ich'))?.aktiverPlanId).toBe(PLAENE[0].id);

    await d.uebungen.update(UEBUNGEN[0].id, { name: 'Mein Name' });
    await d.uebungen.add({ ...UEBUNGEN[0], id: 'eigene-1', name: 'Eigene', eigene: true });
    await stammdatenEinspielen(d, UEBUNGEN, PLAENE);
    expect((await d.uebungen.get(UEBUNGEN[0].id))?.name).toBe('Mein Name');
    expect(await d.uebungen.count()).toBe(UEBUNGEN.length + 1);
  });

  it('ergänzt Videos bei schon gespeicherten Übungen und behält die Gerätenotiz', async () => {
    const d = neueDb();
    await stammdatenEinspielen(d, UEBUNGEN.map(({ video: _, ...u }) => u), PLAENE);
    await d.uebungen.update('pallof-press', { notiz: 'Höhe 8' });
    await stammdatenEinspielen(d, UEBUNGEN, PLAENE);
    const mitVideo = (await d.uebungen.toArray()).filter((u) => u.video).map((u) => u.id);
    expect(mitVideo.sort()).toEqual(['pallof-press', 'stossen-kabel']);
    expect((await d.uebungen.get('pallof-press'))?.notiz).toBe('Höhe 8');
  });

  it('stellt alte Pläne auf Brustpressen um und behält Trainings', async () => {
    const name = `alt-${++nr}`;
    const alt = new Dexie(name);
    alt.version(1).stores({
      uebungen: 'id, hauptmuskel', plaene: 'id', trainings: '++id, start, planTagId',
      saetze: '++id, trainingId, uebungId, [uebungId+trainingId]', koerper: '++id, &datum', essen: '++id, datum',
      essenVorlagen: '++id, name', einstellungen: 'id',
    });
    const pu = (uebungId: string) => ({ uebungId, saetze: 3, wdhMin: 6, wdhMax: 10, pauseSek: 90 });
    await alt.table('plaene').add({ id: 'p', name: 'P', tage: [
      { id: 'a', name: 'A', ort: 'studio', uebungen: [pu('bankdruecken-lh'), pu('beinpresse')] },
      { id: 'b', name: 'B', ort: 'studio', uebungen: [pu('bankdruecken-lh'), pu('brustpresse-maschine')] },
    ] });
    await alt.table('trainings').add({ start: '2026-12-21T10:00:00.000Z', ort: 'studio' });
    alt.close();
    const d = new FitnessDB(name);
    const plan = (await d.plaene.get('p'))!;
    expect(plan.tage[0].uebungen.map((x) => x.uebungId)).toEqual(['brustpresse-maschine', 'beinpresse']);
    expect(plan.tage[1].uebungen[0].uebungId).toBe('bankdruecken-lh'); // nie doppelt
    expect(await d.trainings.count()).toBe(1);
  });

  it('kein Plan enthält Bankdrücken', () => {
    const ids = PLAENE.flatMap((p) => p.tage.flatMap((t) => t.uebungen.map((x) => x.uebungId)));
    expect(ids.filter((x) => /bankdruecken|schraegbank/.test(x))).toEqual([]);
    for (const t of PLAENE.flatMap((p) => p.tage)) expect(new Set(t.uebungen.map((x) => x.uebungId)).size, t.id).toBe(t.uebungen.length);
  });

  it('Sicherung: exportieren und in leere Datenbank zurückspielen', async () => {
    const a = neueDb();
    await stammdatenEinspielen(a, UEBUNGEN, PLAENE);
    const tid = await a.trainings.add({ start: '2026-12-16T18:00:00.000Z', ort: 'zuhause' });
    await a.saetze.add({ trainingId: tid, uebungId: UEBUNGEN[0].id, nr: 1, gewichtKg: 60, wdh: 8, aufwaermen: false, zeit: '2026-12-16T18:05:00.000Z' });
    await a.koerper.add({ datum: '2026-12-15', gewichtKg: 80.5 });

    const s = JSON.parse(JSON.stringify(await sicherungErstellen(a)));
    expect(sicherungPruefen(s)).toBe(true);

    const b = neueDb();
    await sicherungEinspielen(b, s);
    expect(await b.saetze.count()).toBe(1);
    expect((await b.saetze.toArray())[0].trainingId).toBe(tid);
    expect((await b.koerper.toArray())[0].gewichtKg).toBe(80.5);
    expect(await b.uebungen.count()).toBe(UEBUNGEN.length);
  });

  it('Sicherung im alten Format (ohne Laufpad) lässt sich weiter einspielen', async () => {
    const a = neueDb();
    await a.koerper.add({ datum: '2026-12-15', gewichtKg: 80.5 });
    const { laufen: _, ...alt } = (await sicherungErstellen(a)).daten;
    const b = neueDb();
    await b.laufen.add({ datum: '2026-12-20', minuten: 10 });
    await sicherungEinspielen(b, { app: 'fitness-app', version: 1, erstellt: '2026-12-15T10:00:00Z', daten: alt });
    expect(await b.koerper.count()).toBe(1);
    expect(await b.laufen.count()).toBe(0);
    await expect(sicherungEinspielen(b, { app: 'fitness-app', version: 2, erstellt: '', daten: alt })).rejects.toThrow();
    expect(await b.koerper.count()).toBe(1);
  });

  it('Update auf Version 3 behält alle Trainings', async () => {
    const name = `alt-${Math.random()}`;
    const alt = new Dexie(name);
    alt.version(2).stores({ uebungen: 'id, hauptmuskel', plaene: 'id', trainings: '++id, start, planTagId', saetze: '++id, trainingId, uebungId, [uebungId+trainingId]', koerper: '++id, &datum', essen: '++id, datum', essenVorlagen: '++id, name', einstellungen: 'id' });
    await alt.table('trainings').add({ start: '2026-12-21T18:00:00Z', ort: 'studio' });
    await alt.table('saetze').add({ trainingId: 1, uebungId: 'x', nr: 1, gewichtKg: 40, wdh: 10, aufwaermen: false, zeit: '2026-12-21T18:05:00Z' });
    alt.close();
    const neu = new FitnessDB(name);
    expect(await neu.trainings.count()).toBe(1);
    expect((await neu.saetze.toArray())[0].gewichtKg).toBe(40);
    await neu.laufen.add({ datum: '2026-12-22', minuten: 30 });
    expect(await neu.laufen.count()).toBe(1);
  });

  it('lehnt fremde Dateien ab und lässt Daten unberührt', async () => {
    const d = neueDb();
    await d.koerper.add({ datum: '2026-12-15', gewichtKg: 80.5 });
    await expect(sicherungEinspielen(d, { irgendwas: 1 })).rejects.toThrow();
    expect(await d.koerper.count()).toBe(1);
  });

  it('benennt Sicherungen mit Datum', () => {
    expect(sicherungsDateiname(new Date(2026, 11, 5))).toBe('Training-Sicherung-2026-12-05.json');
  });
});
