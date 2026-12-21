import { describe, expect, it } from 'vitest';
import { PLAENE } from '../data/plaene';
import { UEBUNGEN } from '../data/uebungen';
import { BILDER } from '../data/bilder';
import { KOERPER } from '../data/koerper';
import { aufwaermSaetze, einheiten, geschaetzteMinuten, neuAnlaufen, rekorde, saetzeProMuskel, wochenblick } from './auswertung';
import { berichtText, planLesen } from './bericht';
import { tageZwischen, tagPlus } from './datum';
import { kcalZielAnpassen, lebensmittelSuchen, portion, produktLesen, verbrauchSchaetzen } from './essen';
import { pauseFuer } from './pausen';
import { leichter, naechsterVorschlag, schwerer } from './progression';
import { letzterTagId, naechsterSatz } from './training';
import type { Satz } from './types';

const nachId = new Map(UEBUNGEN.map((u) => [u.id, u]));
const U = (id: string) => nachId.get(id)!;
let nr = 0;
const satz = (uebungId: string, trainingId: number, gewichtKg: number, wdh: number, mehr: Partial<Satz> = {}): Satz => ({
  id: ++nr, nr, uebungId, trainingId, gewichtKg, wdh, aufwaermen: false, zeit: new Date(2026, 0, trainingId, 18).toISOString(), ...mehr,
});

describe('Sätze pro Muskel', () => {
  it('Hauptmuskel ganz, Nebenmuskel halb, Seiten zusammen, Aufwärmen nicht', () => {
    const m = saetzeProMuskel([
      satz('brustpresse-maschine', 1, 40, 10), satz('brustpresse-maschine', 1, 20, 10, { aufwaermen: true }),
      satz('rudern-kh-einarmig', 1, 20, 10, { seite: 'links' }), satz('rudern-kh-einarmig', 1, 20, 10, { seite: 'rechts' }),
    ], nachId);
    expect(m.get('brust')).toBe(1);
    expect(m.get('trizeps')).toBe(0.5);
    expect(m.get('ruecken')).toBe(1);
    expect(m.get('bizeps')).toBe(0.5);
  });
});

describe('Stillstand', () => {
  const lauf = (...w: [number, number][]) => w.map(([kg, wdh], i) => satz('brustpresse-maschine', i + 1, kg, wdh));
  it('schlägt nach 4 Trainings ohne Fortschritt rund 10 % weniger vor', () => {
    expect(neuAnlaufen(U('brustpresse-maschine'), lauf([50, 8], [50, 8], [50, 7], [50, 8], [50, 8]))).toBe(45);
  });
  it('schweigt bei Fortschritt, zu wenig Daten und nach einem Neustart', () => {
    const u = U('brustpresse-maschine');
    expect(neuAnlaufen(u, lauf([50, 8], [50, 8], [50, 7], [50, 8], [50, 9]))).toBeUndefined();
    expect(neuAnlaufen(u, lauf([50, 8], [50, 8], [50, 8], [50, 8]))).toBeUndefined();
    expect(neuAnlaufen(u, lauf([50, 8], [50, 8], [50, 8], [50, 8], [50, 8], [45, 10], [45, 10]))).toBeUndefined();
  });
  it('das leichtere Startgewicht steht im Formular, bis der erste Satz eingetragen ist', () => {
    const tu = { uebungId: 'brustpresse-maschine', saetze: 3, wdhMin: 6, wdhMax: 10, pauseSek: 120, startKg: 45 };
    const letzte = lauf([50, 8]);
    expect(naechsterSatz(U(tu.uebungId), tu, letzte, [])).toEqual({ gewichtKg: 45, wdh: 10 });
    expect(naechsterSatz(U(tu.uebungId), tu, letzte, lauf([47.5, 9])).gewichtKg).toBe(47.5);
  });
});

describe('Rekorde', () => {
  const u = U('brustpresse-maschine');
  it('erkennt mehr Gewicht und mehr Wiederholungen, aber nicht das erste Mal', () => {
    const frueher = [satz(u.id, 1, 40, 8), satz(u.id, 1, 35, 12)];
    const a = satz(u.id, 2, 45, 5), b = satz(u.id, 2, 40, 9), c = satz(u.id, 2, 40, 9), d = satz(u.id, 2, 20, 30);
    const r = rekorde(u, frueher, [a, b, c, d]);
    expect(r.get(a.id!)).toBe('Bestwert: 45 kg');
    expect(r.get(b.id!)).toBe('Bestwert: 9 Wdh. mit 40 kg');
    expect(r.has(c.id!)).toBe(false);
    expect(r.has(d.id!)).toBe(false);
    expect(rekorde(u, [], [a]).size).toBe(0);
  });
  it('bester Satz je Training, nach Datum sortiert', () => {
    const e = einheiten(u, [satz(u.id, 3, 40, 10), satz(u.id, 2, 40, 6), satz(u.id, 2, 40, 8)]);
    expect(e.map((x) => [x.trainingId, x.bester.wdh])).toEqual([[2, 8], [3, 10]]);
  });
});

describe('Gewichtsstufen und Aufwärmen', () => {
  const u = { ...U('brustpresse-maschine'), stufen: [10, 17, 25, 32, 39, 46] };
  it('springt nur auf vorhandene Stufen', () => {
    expect(schwerer(32, u)).toBe(39);
    expect(schwerer(46, u)).toBe(46);
    expect(leichter(32, u)).toBe(25);
    expect(leichter(10, u)).toBe(10);
    expect(naechsterVorschlag(u, { saetze: 1, wdhMin: 6, wdhMax: 10 }, [satz(u.id, 1, 32, 10)]).gewichtKg).toBe(39);
    expect(naechsterVorschlag(u, { saetze: 1, wdhMin: 6, wdhMax: 10 }, [satz(u.id, 1, 46, 10)]).grund).toBe('halten');
  });
  it('Aufwärmsätze nur bei schweren Übungen', () => {
    expect(aufwaermSaetze(U('brustpresse-maschine'), 40, 120)).toEqual([{ gewichtKg: 20, wdh: 8 }, { gewichtKg: 30, wdh: 4 }]);
    expect(aufwaermSaetze(U('seitheben-kh'), 40, 60)).toEqual([]);
    expect(aufwaermSaetze(u, 40, 120)).toEqual([{ gewichtKg: 17, wdh: 8 }, { gewichtKg: 25, wdh: 4 }]);
  });
});

describe('Plan-Ablauf', () => {
  it('schätzt für jeden Plan-Tag eine glaubhafte Dauer', () => {
    for (const t of PLAENE.flatMap((p) => p.tage)) {
      const m = geschaetzteMinuten(t.uebungen, nachId, pauseFuer);
      expect(m, t.id).toBeGreaterThanOrEqual(20);
      expect(m, t.id).toBeLessThanOrEqual(90);
    }
  });
  it('ausgelassener Tag zählt nur, solange danach nicht trainiert wurde', () => {
    const p = PLAENE[0];
    const aus = { planId: p.id, tagId: p.tage[1].id, zeit: '2026-12-22T10:00:00Z' };
    expect(letzterTagId(p, { start: '2026-12-20T10:00:00Z', planTagId: p.tage[0].id }, aus)).toBe(p.tage[1].id);
    expect(letzterTagId(p, { start: '2026-12-23T10:00:00Z', planTagId: p.tage[2].id }, aus)).toBe(p.tage[2].id);
    expect(letzterTagId(PLAENE[1], undefined, aus)).toBeUndefined();
  });
});

describe('Essen', () => {
  it('rechnet Portionen und sucht sinnvoll', () => {
    expect(portion({ name: 'Magerquark', kcal: 66, eiweissG: 11.8 }, 250)).toEqual({ name: 'Magerquark 250 g', kcal: 165, eiweissG: 29.5 });
    const l = ['Milchreis', 'Reis poliert, roh', 'Suppe mit Reis'].map((name) => ({ name, kcal: 1, eiweissG: 1 }));
    expect(lebensmittelSuchen(l, 'reis').map((x) => x.name)).toEqual(['Reis poliert, roh', 'Suppe mit Reis', 'Milchreis']);
  });
  it('liest Open Food Facts und lehnt unmögliche Werte ab', () => {
    const p = (nutriments: object) => ({ product: { product_name: 'Skyr', brands: 'Muster, X', nutriments } });
    expect(produktLesen(p({ 'energy-kcal_100g': '63', proteins_100g: 11 }))).toMatchObject({ name: 'Muster Skyr', kcal: 63, eiweissG: 11 });
    expect(produktLesen(p({ 'energy-kcal_100g': 5000, proteins_100g: 11 }))).toBeUndefined();
    expect(produktLesen({ status: 0 })).toBeUndefined();
  });
  it('schätzt den Verbrauch erst mit genug Daten', () => {
    const heute = '2026-12-22';
    const tage = Array.from({ length: 20 }, (_, i) => tagPlus(heute, i - 20));
    const koerper = tage.map((datum, i) => ({ datum, gewichtKg: 90 - i * 0.05 }));
    const essen = tage.map((datum) => ({ datum, kcal: 2200 }));
    expect(verbrauchSchaetzen(koerper, essen, heute)).toBe(2600);
    expect(verbrauchSchaetzen(koerper, essen.slice(0, 5), heute)).toBeUndefined();
    expect(kcalZielAnpassen(2600, 'abnehmen', 2000)).toBe(2150);
    expect(kcalZielAnpassen(3500, 'abnehmen', 2000)).toBe(2200);
    expect(kcalZielAnpassen(1500, 'abnehmen', 1650)).toBe(1600);
  });
});

describe('Wochenbericht und Plan laden', () => {
  const montag = new Date(2026, 11, 21);
  const start = new Date(2026, 11, 22, 18).toISOString();
  const woche = wochenblick(montag, {
    trainings: [{ id: 1, start, ende: start, ort: 'studio' }], saetze: [satz('brustpresse-maschine', 1, 40, 10)], nachId,
    koerper: [{ datum: '2026-12-22', gewichtKg: 77.7 }], laufen: [{ datum: '2026-12-23', minuten: 30 }, { datum: '2026-12-28', minuten: 99 }],
    essen: [{ datum: '2026-12-21', eiweissG: 100 }, { datum: '2026-12-22', eiweissG: 140 }],
  });
  it('fasst nur die eine Woche zusammen', () => {
    expect(woche).toMatchObject({ studio: 1, laufMin: 30, eiweissProTag: 120, essenTage: 2 });
  });
  it('Körperwerte und Beschwerden stehen nur auf Wunsch drin', () => {
    const basis = { woche, montag: '2026-12-21', plan: PLAENE[0], uebungen: UEBUNGEN, verlauf: new Map() };
    expect(berichtText({ ...basis, mitKoerper: false })).not.toMatch(/77,7|Beschwerden/);
    expect(berichtText({ ...basis, mitKoerper: true, beschwerden: ['Testwort'] })).toMatch(/77,7[\s\S]*Testwort/);
  });
  it('liest einen gültigen Plan aus Text und weist Fehler zurück', () => {
    const e = (x: object) => `Gern!\n\`\`\`json\n{"name":"Neu","tage":[{"name":"A","ort":"studio","uebungen":[${JSON.stringify(x)}]}]}\n\`\`\`\nViel Spaß`;
    const gut = { id: 'brustpresse-maschine', saetze: 3, wdhMin: 6, wdhMax: 10 };
    expect(planLesen(e(gut), UEBUNGEN, 'x').tage[0].uebungen[0]).toMatchObject({ uebungId: gut.id, saetze: 3 });
    expect(() => planLesen(e({ ...gut, id: 'erfunden' }), UEBUNGEN, 'x')).toThrow('erfunden');
    expect(() => planLesen(e({ ...gut, saetze: 99 }), UEBUNGEN, 'x')).toThrow();
    expect(() => planLesen(e({ ...gut, wdhMax: 2 }), UEBUNGEN, 'x')).toThrow();
    expect(() => planLesen('kein Plan', UEBUNGEN, 'x')).toThrow('lesbarer Plan');
  });
});

describe('Bausteine', () => {
  it('Bilder gehören zu echten Übungen, die Körperkarte kennt alle Muskeln', () => {
    expect(Object.keys(BILDER).filter((id) => !nachId.has(id))).toEqual([]);
    const da = new Set([...KOERPER.vorn, ...KOERPER.hinten].map((x) => x.muskel));
    expect(UEBUNGEN.filter((u) => !da.has(u.hauptmuskel))).toEqual([]);
  });
  it('Datumsrechnung über Monats- und Zeitumstellung', () => {
    expect(tagPlus('2026-12-31', 1)).toBe('2027-01-01');
    expect(tagPlus('2026-03-28', 2)).toBe('2026-03-30');
    expect(tageZwischen('2026-03-28', '2026-03-30')).toBe(2);
  });
});
