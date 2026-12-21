import { describe, expect, it } from 'vitest';
import {
  dauerMinuten, eintragFuer, endeZeitpunkt, istErledigt, naechsterSatz, naechsterTag, pauseNachSatz, satzText, tagUebungen, uebungAmOrt,
  wochenStart, zahlLesen,
} from './training';
import { leichter, naechsterVorschlag, schwerer } from './progression';
import type { Plan, Seite, Uebung } from './types';

const u = (x: Partial<Uebung> = {}): Uebung => ({
  id: 'x', name: 'X', hauptmuskel: 'brust', nebenmuskeln: [], geraet: 'maschine', orte: ['studio'],
  art: 'gewicht', einseitig: false, schrittKg: 5, ...x,
});
const tu = { uebungId: 'x', saetze: 3, wdhMin: 6, wdhMax: 10, pauseSek: 120 };
const s = (gewichtKg: number, wdh: number, seite?: Seite, aufwaermen = false) => ({ gewichtKg, wdh, seite, aufwaermen });

describe('Trainingsablauf', () => {
  it('Einstieg: ein Satz weniger, aber mindestens 2', () => {
    const tag = { id: 't', name: 'T', ort: 'studio' as const, uebungen: [4, 3, 2, 1].map((saetze) => ({ ...tu, saetze })) };
    expect(tagUebungen(tag, true).map((x) => x.saetze)).toEqual([3, 2, 2, 1]);
    expect(tagUebungen(tag, false).map((x) => x.saetze)).toEqual([4, 3, 2, 1]);
  });

  it('wechselt der Reihe nach durch die Tage', () => {
    const plan = { id: 'p', name: 'P', tage: ['a', 'b', 'c'].map((id) => ({ id, name: id, ort: 'studio' as const, uebungen: [] })) } as Plan;
    expect(naechsterTag(plan)?.id).toBe('a');
    expect(naechsterTag(plan, 'a')?.id).toBe('b');
    expect(naechsterTag(plan, 'c')?.id).toBe('a');
    expect(naechsterTag(plan, 'fremd')?.id).toBe('a');
  });

  it('erstes Mal: Gewicht bleibt leer, danach wie der letzte Satz', () => {
    expect(naechsterSatz(u(), tu, [], [])).toEqual({ gewichtKg: undefined, wdh: 6 });
    expect(naechsterSatz(u(), tu, [], [s(40, 9)])).toEqual({ gewichtKg: 40, wdh: 9 });
    expect(naechsterSatz(u({ art: 'koerpergewicht' }), tu, [], []).gewichtKg).toBe(0);
  });

  it('gleiches Gewicht: eine Wiederholung mehr als im selben Satz beim letzten Mal', () => {
    const letzte = [s(60, 10), s(60, 8), s(60, 7)];
    expect(naechsterSatz(u(), tu, letzte, [])).toEqual({ gewichtKg: 60, wdh: 10 });
    expect(naechsterSatz(u(), tu, letzte, [s(60, 10)])).toEqual({ gewichtKg: 60, wdh: 9 });
  });

  it('alles geschafft: mehr Gewicht, wieder unten anfangen', () => {
    expect(naechsterSatz(u(), tu, [s(60, 10), s(60, 10), s(60, 10)], [])).toEqual({ gewichtKg: 65, wdh: 6 });
  });

  it('Aufwärmsätze verändern die Vorgabe nicht', () => {
    expect(naechsterSatz(u(), tu, [s(60, 8)], [s(20, 12, undefined, true)])).toEqual({ gewichtKg: 60, wdh: 9 });
  });

  it('einseitig: wechselt die Seite und vergleicht je Seite', () => {
    const e = u({ einseitig: true });
    const letzte = [s(20, 9, 'links'), s(20, 7, 'rechts')];
    expect(naechsterSatz(e, tu, letzte, [])).toEqual({ gewichtKg: 20, wdh: 10, seite: 'links' });
    expect(naechsterSatz(e, tu, letzte, [s(20, 10, 'links')])).toEqual({ gewichtKg: 20, wdh: 8, seite: 'rechts' });
  });

  it('Pause: keine zwischen links und rechts, kurze nach dem Aufwärmen', () => {
    const e = u({ einseitig: true });
    expect(pauseNachSatz(e, tu, [], s(20, 8, 'links'))).toBe(0);
    expect(pauseNachSatz(e, tu, [s(20, 8, 'links')], s(20, 8, 'rechts'))).toBe(120);
    expect(pauseNachSatz(u(), tu, [], s(20, 8, undefined, true))).toBe(60);
    expect(pauseNachSatz(u(), tu, [], s(60, 8))).toBe(120);
  });

  it('erkennt fertige Übungen', () => {
    const drei = [s(60, 8), s(60, 8), s(60, 8)];
    expect(istErledigt(tu, u(), drei)).toBe(true);
    expect(istErledigt(tu, u({ einseitig: true }), drei)).toBe(false);
    expect(istErledigt(tu, u(), [s(20, 8, undefined, true), ...drei.slice(1)])).toBe(false);
    expect(istErledigt({ ...tu, uebersprungen: true }, u(), [])).toBe(true);
  });

  it('vergessenes Training endet mit dem letzten Satz', () => {
    const jetzt = new Date('2026-12-22T20:00:00.000Z');
    expect(endeZeitpunkt(jetzt, '2026-12-22T10:00:00.000Z')).toBe('2026-12-22T10:00:00.000Z');
    expect(endeZeitpunkt(jetzt, '2026-12-22T19:50:00.000Z')).toBe(jetzt.toISOString());
    expect(dauerMinuten({ start: '2026-12-22T19:00:00.000Z' }, jetzt)).toBe(60);
  });

  it('Tausch passt den Zielbereich nur bei Zeit-Übungen an', () => {
    const alt = { ...tu, notiz: 'Pro Seite' };
    expect(eintragFuer(alt, u(), u({ id: 'y' }))).toEqual({ ...tu, uebungId: 'y' });
    expect(eintragFuer(alt, u(), u({ id: 'y', art: 'zeit' }))).toMatchObject({ wdhMin: 30, wdhMax: 45 });
  });

  it('schreibt Sätze lesbar', () => {
    expect(satzText(s(62.5, 8), u())).toBe('62,5 kg × 8');
    expect(satzText(s(0, 9), u({ art: 'koerpergewicht' }))).toBe('9 Wdh.');
    expect(satzText(s(5, 9), u({ art: 'koerpergewicht' }))).toBe('+5 kg × 9');
    expect(satzText(s(20, 45, 'rechts'), u({ art: 'zeit' }))).toBe('R 20 kg · 45 Sek.');
  });

  it('Hanteln zu Hause: 2,5er-Stufen und Schluss bei 24 kg', () => {
    const kh = u({ geraet: 'kurzhantel', schrittKg: 2 });
    expect(uebungAmOrt(kh, 'studio').schrittKg).toBe(2);
    expect(uebungAmOrt(u(), 'zuhause').maxKg).toBeUndefined();
    const z = uebungAmOrt(kh, 'zuhause');
    expect([schwerer(12.5, z), schwerer(14, z), schwerer(22.5, z), leichter(24, z), leichter(2.5, z)]).toEqual([15, 15, 24, 22.5, 0]);
    const v = naechsterVorschlag(z, tu, [s(24, 10), s(24, 10), s(24, 10)]);
    expect([v.grund, v.gewichtKg]).toEqual(['halten', 24]);
  });

  it('Woche beginnt am Montag', () => {
    expect(wochenStart(new Date(2026, 11, 27, 23)).getDate()).toBe(21); // Sonntag
    expect(wochenStart(new Date(2026, 11, 21, 1)).getDate()).toBe(21); // Montag
  });

  it('liest Eingaben mit Komma und lehnt Unsinn ab', () => {
    expect(zahlLesen('62,5')).toBe(62.5);
    expect(zahlLesen(' 8 ')).toBe(8);
    for (const x of ['', 'abc', '-5', '1,2,3', '5kg']) expect(zahlLesen(x)).toBeUndefined();
  });
});
