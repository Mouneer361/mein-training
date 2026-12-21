import type { FitnessDB } from './db';

/** Format der Sicherungsdatei. Bei Änderungen am Aufbau `version` erhöhen. */
export interface Sicherung {
  app: 'fitness-app';
  version: 1;
  erstellt: string;
  daten: Record<string, unknown[]>;
}

const TABELLEN = [
  'uebungen',
  'plaene',
  'trainings',
  'saetze',
  'koerper',
  'essen',
  'essenVorlagen',
  'einstellungen',
] as const;

export async function sicherungErstellen(d: FitnessDB): Promise<Sicherung> {
  const daten: Record<string, unknown[]> = {};
  for (const t of TABELLEN) daten[t] = await d.table(t).toArray();
  return { app: 'fitness-app', version: 1, erstellt: new Date().toISOString(), daten };
}

export function sicherungPruefen(x: unknown): x is Sicherung {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<Sicherung>;
  if (s.app !== 'fitness-app' || s.version !== 1 || !s.daten || typeof s.daten !== 'object') {
    return false;
  }
  return TABELLEN.every((t) => Array.isArray((s.daten as Record<string, unknown>)[t]));
}

/** Ersetzt ALLE Daten durch den Inhalt der Sicherung (alles oder nichts). */
export async function sicherungEinspielen(d: FitnessDB, x: unknown): Promise<void> {
  if (!sicherungPruefen(x)) throw new Error('Das ist keine gültige Sicherungsdatei.');
  await d.transaction('rw', TABELLEN.map((t) => d.table(t)), async () => {
    for (const t of TABELLEN) {
      await d.table(t).clear();
      await d.table(t).bulkAdd(x.daten[t]);
    }
  });
}

export function sicherungsDateiname(jetzt = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `Training-Sicherung-${jetzt.getFullYear()}-${p(jetzt.getMonth() + 1)}-${p(jetzt.getDate())}.json`;
}
