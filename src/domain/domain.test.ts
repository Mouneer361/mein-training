import { describe, expect, it } from 'vitest';
import { arbeitsgewicht, besterSatz, e1rm, naechsterVorschlag, zielText } from './progression';
import { gewichtsSchnitt, grundumsatz, naehrziele, tagesbedarf } from './ernaehrung';

const lh = { schrittKg: 2.5, art: 'gewicht' as const };
const plan = { saetze: 3, wdhMin: 6, wdhMax: 10 };
const satz = (gewichtKg: number, wdh: number, aufwaermen = false) => ({ gewichtKg, wdh, aufwaermen });

describe('Progression', () => {
  it('schätzt das Maximalgewicht', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 10)).toBeCloseTo(133.33, 1);
    expect(e1rm(0, 10)).toBe(0);
  });

  it('steigert genau um einen Schritt, auch bei krummen Gewichten', () => {
    const kh = { schrittKg: 2, art: 'gewicht' as const };
    const v = naechsterVorschlag(kh, plan, [satz(15, 10), satz(15, 10), satz(15, 10)]);
    expect(v.gewichtKg).toBe(17);
    expect(v.text).toContain('17 kg (+2)');
    expect(naechsterVorschlag(kh, plan, [satz(15, 3), satz(15, 3), satz(15, 3)]).gewichtKg).toBe(13);
  });

  it('Körpergewicht: empfiehlt nie „leichter“ mit 0 kg', () => {
    const kg = { schrittKg: 2.5, art: 'koerpergewicht' as const };
    const v = naechsterVorschlag(kg, { saetze: 3, wdhMin: 5, wdhMax: 10 }, [satz(0, 2), satz(0, 2), satz(0, 2)]);
    expect(v.grund).toBe('wdhSteigern');
    expect(v.text).toContain('leichtere Variante');
    expect(v.text).not.toContain('0 kg');
    const oben = naechsterVorschlag(kg, { saetze: 3, wdhMin: 5, wdhMax: 10 }, [satz(0, 10), satz(0, 10), satz(0, 10)]);
    expect(oben.gewichtKg).toBe(2.5);
    expect(oben.text).toContain('Zusatzgewicht');
  });

  it('einseitige Übungen: steigert erst, wenn beide Seiten geschafft sind', () => {
    const e = { schrittKg: 2, art: 'gewicht' as const, einseitig: true };
    const eine = [satz(20, 10), satz(20, 10), satz(20, 10)];
    expect(naechsterVorschlag(e, plan, eine).grund).toBe('wdhSteigern');
    expect(naechsterVorschlag(e, plan, [...eine, ...eine]).grund).toBe('steigern');
  });

  it('beschreibt das Ziel mit Einheit und Seite', () => {
    const z = { saetze: 2, wdhMin: 30, wdhMax: 45 };
    expect(zielText(z, { art: 'zeit', einseitig: true })).toBe('2 × 30–45 Sek. je Seite');
    expect(zielText(z, { art: 'gewicht', einseitig: false })).toBe('2 × 30–45 Wdh.');
  });

  it('erstes Mal: kein Gewicht vorgeben', () => {
    expect(naechsterVorschlag(lh, plan, []).grund).toBe('erstesMal');
  });

  it('steigert, wenn alle Sätze oben sind', () => {
    const v = naechsterVorschlag(lh, plan, [satz(40, 10, true), satz(60, 10), satz(60, 10), satz(60, 11)]);
    expect(v.grund).toBe('steigern');
    expect(v.gewichtKg).toBe(62.5);
  });

  it('nimmt nach einem Testlauf das Arbeitsgewicht, nicht den zu schweren Versuch', () => {
    expect(arbeitsgewicht([satz(30, 10), satz(35, 10), satz(40, 4), satz(35, 9)])).toBe(35);
    expect(arbeitsgewicht([satz(20, 10), satz(25, 10), satz(30, 10)])).toBe(30);
    expect(naechsterVorschlag(lh, plan, [satz(30, 10), satz(35, 10), satz(40, 4), satz(35, 9)]).gewichtKg).toBe(35);
  });

  it('hält das Gewicht, wenn noch nicht alle Sätze oben sind', () => {
    const v = naechsterVorschlag(lh, plan, [satz(60, 10), satz(60, 9), satz(60, 8)]);
    expect(v.grund).toBe('wdhSteigern');
    expect(v.gewichtKg).toBe(60);
  });

  it('steigert nicht bei zu wenigen Sätzen', () => {
    expect(naechsterVorschlag(lh, plan, [satz(60, 10), satz(60, 10)]).grund).toBe('wdhSteigern');
  });

  it('geht leichter, wenn es deutlich zu schwer war', () => {
    const v = naechsterVorschlag(lh, plan, [satz(60, 4), satz(60, 3), satz(60, 3)]);
    expect(v.grund).toBe('leichter');
    expect(v.gewichtKg).toBe(57.5);
  });

  it('Zeit-Übungen bekommen kein Gewicht', () => {
    const v = naechsterVorschlag({ schrittKg: 0, art: 'zeit' }, { saetze: 2, wdhMin: 20, wdhMax: 40 }, [satz(0, 30), satz(0, 25)]);
    expect(v.grund).toBe('wdhSteigern');
    expect(v.gewichtKg).toBe(0);
  });

  it('findet den besten Satz ohne Aufwärmsätze', () => {
    expect(besterSatz([satz(100, 5, true), satz(80, 8), satz(85, 5)])).toEqual(satz(80, 8));
    expect(besterSatz([])).toBeUndefined();
  });

  it('findet den besten Satz bei Körpergewichts-Übungen', () => {
    expect(besterSatz([satz(0, 5), satz(0, 9), satz(0, 7)])?.wdh).toBe(9);
    expect(besterSatz([satz(0, 12), satz(2.5, 3)], 80)?.wdh).toBe(12);
  });
});

describe('Ernährung', () => {
  const ich = { gewichtKg: 80, groesseCm: 175, alter: 30, trainingstage: 3 };

  it('berechnet Grundumsatz und Bedarf', () => {
    expect(grundumsatz(ich)).toBeCloseTo(1748.75, 2);
    expect(tagesbedarf(ich)).toBeCloseTo(2448.25, 2);
  });

  it('berechnet Ziele fürs Abnehmen', () => {
    const z = naehrziele(ich, 'abnehmen');
    expect(z.kcal).toBe(2000);
    expect(z.eiweissG).toBe(150);
    expect(z.fettG).toBe(65);
    expect(z.eiweissG * 4 + z.fettG * 9 + z.kohlenhydrateG * 4).toBeLessThanOrEqual(z.kcal + 20);
  });

  it('bildet den 7-Tage-Durchschnitt', () => {
    const e = [
      { datum: '2026-12-01', gewichtKg: 99 },
      { datum: '2026-12-10', gewichtKg: 92 },
      { datum: '2026-12-12', gewichtKg: 91 },
      { datum: '2026-12-13' },
      { datum: '2026-12-15', gewichtKg: 90 },
    ];
    expect(gewichtsSchnitt(e, '2026-12-15')).toBeCloseTo(91, 5);
    expect(gewichtsSchnitt(e, '2026-11-01')).toBeUndefined();
  });
});
