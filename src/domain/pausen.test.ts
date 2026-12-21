import { describe, expect, it } from 'vitest';
import { PLAENE } from '../data/plaene';
import { UEBUNGEN } from '../data/uebungen';
import { pauseFuer, PAUSEN_IDS, uhrzeit } from './pausen';

const pause = (id: string, imPlan = 75) => pauseFuer(UEBUNGEN.find((u) => u.id === id)!, { pauseSek: imPlan });

describe('Pausen', () => {
  it('kennt nur Übungen, die es gibt', () => {
    const ids = new Set(UEBUNGEN.map((u) => u.id));
    expect(PAUSEN_IDS.filter((id) => !ids.has(id))).toEqual([]);
  });

  it('gibt Beinen am meisten, Isolation 1 Minute', () => {
    expect(pause('beinpresse')).toBe(150);
    expect(pause('brustpresse-maschine')).toBe(120);
    expect(pause('liegestuetz')).toBe(90);
    expect(pause('trizeps-druecken-kabel')).toBe(60);
    expect(pause('kabel-fliegende')).toBe(60);
    expect(pause('kurzer-fuss', 20)).toBe(20);
  });

  it('bleibt bei allen Studio-Übungen zwischen 1:00 und 2:30', () => {
    for (const x of PLAENE.flatMap((p) => p.tage).filter((t) => t.ort === 'studio').flatMap((t) => t.uebungen)) {
      expect([60, 90, 120, 150], x.uebungId).toContain(pause(x.uebungId, x.pauseSek));
    }
  });

  it('schreibt Minuten und Sekunden', () => {
    expect([60, 90, 150, 5].map(uhrzeit)).toEqual(['1:00', '1:30', '2:30', '0:05']);
  });
});
