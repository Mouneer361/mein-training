import type { PlanUebung, Uebung } from './types';

// Wunsch des Nutzers (21.12.2026): Beine und Mehrgelenk-Übungen länger, Isolation 1 Minute.
const gruppe = (sek: number, ...ids: string[]) => ids.map((id) => [id, sek] as const);

const PAUSEN = new Map<string, number>([
  ...gruppe(150,
    'kniebeuge-lh', 'beinpresse', 'kreuzheben-lh', 'rumaenisches-kreuzheben-lh', 'rumaenisches-kreuzheben-kh',
    'hip-thrust-lh', 'bulgarian-split-squat', 'goblet-squat'),
  ...gruppe(120,
    'bankdruecken-lh', 'schraegbank-lh', 'bankdruecken-kh', 'schraegbank-kh', 'bankdruecken-eng-lh',
    'brustpresse-maschine', 'brustpresse-schraeg-maschine', 'dips', 'dips-vorgebeugt', 'klimmzug', 'klimmzug-untergriff',
    'latziehen-breit', 'latziehen-untergriff-eng', 'rudern-kabel-sitzend', 'rudern-lh-vorgebeugt', 'rudern-kh-einarmig',
    'rudern-kh-vorgebeugt', 'rudern-maschine', 'schulterdruecken-kh', 'schulterdruecken-maschine'),
  ...gruppe(90,
    'bodendruecken-kh', 'liegestuetz', 'liegestuetz-erhoeht', 'liegestuetz-eng', 'rueckenstrecker', 'gluteus-bridge'),
]);
const ISOLATION = 60;
/** Lockere Haltungs- und Fußübungen haben im Plan bewusst nur 20–30 Sekunden. */
const LOCKER = 30;

/** Pause der Übung in Sekunden. Hängt an der Übung, nicht am Plan, und stimmt so auch nach dem Tauschen. */
export function pauseFuer(u: Uebung, tu: Pick<PlanUebung, 'pauseSek'>): number {
  if (u.eigene) return tu.pauseSek;
  return PAUSEN.get(u.id) ?? (tu.pauseSek <= LOCKER ? tu.pauseSek : ISOLATION);
}

/** 90 → "1:30" */
export const uhrzeit = (sek: number) => `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')}`;

export const PAUSEN_IDS = [...PAUSEN.keys()];
