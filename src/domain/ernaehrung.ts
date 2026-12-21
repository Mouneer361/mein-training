import type { Ziel } from './types';

export interface KoerperDaten {
  gewichtKg: number;
  groesseCm: number;
  alter: number;
  /** Trainingstage pro Woche. */
  trainingstage: number;
}

/** Grundumsatz nach Mifflin-St Jeor (Mann). */
export function grundumsatz(k: KoerperDaten): number {
  return 10 * k.gewichtKg + 6.25 * k.groesseCm - 5 * k.alter + 5;
}

export function aktivitaetsFaktor(trainingstage: number): number {
  if (trainingstage <= 1) return 1.3;
  if (trainingstage <= 3) return 1.4;
  if (trainingstage <= 5) return 1.5;
  return 1.6;
}

export function tagesbedarf(k: KoerperDaten): number {
  return grundumsatz(k) * aktivitaetsFaktor(k.trainingstage);
}

export interface Naehrziele {
  kcal: number;
  eiweissG: number;
  fettG: number;
  kohlenhydrateG: number;
}

const runde = (x: number, auf: number) => Math.round(x / auf) * auf;

export function naehrziele(k: KoerperDaten, ziel: Ziel): Naehrziele {
  const bedarf = tagesbedarf(k);
  const kcal = runde(ziel === 'abnehmen' ? bedarf - 450 : ziel === 'aufbauen' ? bedarf + 250 : bedarf, 50);
  const eiweissG = runde(k.gewichtKg * (ziel === 'abnehmen' ? 1.9 : 1.8), 5);
  const fettG = runde(k.gewichtKg * 0.8, 5);
  const kohlenhydrateG = Math.max(0, runde((kcal - eiweissG * 4 - fettG * 9) / 4, 5));
  return { kcal, eiweissG, fettG, kohlenhydrateG };
}

/** Gleitender Durchschnitt über die letzten `tage` Einträge bis einschließlich `bisDatum`. */
export function gewichtsSchnitt(
  eintraege: { datum: string; gewichtKg?: number }[],
  bisDatum: string,
  tage = 7,
): number | undefined {
  const bis = new Date(bisDatum + 'T00:00:00Z').getTime();
  const von = bis - (tage - 1) * 86400000;
  const werte = eintraege
    .filter((e) => e.gewichtKg != null)
    .filter((e) => {
      const t = new Date(e.datum + 'T00:00:00Z').getTime();
      return t >= von && t <= bis;
    })
    .map((e) => e.gewichtKg as number);
  if (!werte.length) return undefined;
  return werte.reduce((a, b) => a + b, 0) / werte.length;
}
