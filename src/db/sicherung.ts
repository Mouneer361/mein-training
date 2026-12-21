import type { FitnessDB } from './db';

/** Fotos sind nicht dabei, sie würden die Datei zu groß machen. Format der Sicherungsdatei. Bei Änderungen am Aufbau `version` erhöhen. */
export interface Sicherung {
  app: 'fitness-app';
  version: 1 | 2;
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
  'laufen',
] as const;

/** Kam erst mit Version 2 dazu und fehlt in älteren Sicherungen. */
const NEU_IN_2: string[] = ['laufen'];

export async function sicherungErstellen(d: FitnessDB): Promise<Sicherung> {
  const daten: Record<string, unknown[]> = {};
  for (const t of TABELLEN) daten[t] = await d.table(t).toArray();
  return { app: 'fitness-app', version: 2, erstellt: new Date().toISOString(), daten };
}

export function sicherungPruefen(x: unknown): x is Sicherung {
  if (!x || typeof x !== 'object') return false;
  const s = x as Partial<Sicherung>;
  if (s.app !== 'fitness-app' || (s.version !== 1 && s.version !== 2) || !s.daten || typeof s.daten !== 'object') {
    return false;
  }
  return TABELLEN.every((t) => (s.version === 1 && NEU_IN_2.includes(t)) || Array.isArray((s.daten as Record<string, unknown>)[t]));
}

/** Ersetzt ALLE Daten durch den Inhalt der Sicherung (alles oder nichts). */
export async function sicherungEinspielen(d: FitnessDB, x: unknown): Promise<void> {
  if (!sicherungPruefen(x)) throw new Error('Das ist keine gültige Sicherungsdatei.');
  await d.transaction('rw', TABELLEN.map((t) => d.table(t)), async () => {
    for (const t of TABELLEN) {
      await d.table(t).clear();
      await d.table(t).bulkAdd(x.daten[t] ?? []);
    }
  });
}

/** Leere App: nichts sichern, damit nie eine leere Datei eine gute ersetzt. */
export async function hatDaten(d: FitnessDB): Promise<boolean> {
  const zahlen = await Promise.all([d.trainings.count(), d.koerper.count(), d.essen.count(), d.laufen.count()]);
  return zahlen.some((n) => n > 0);
}

export function sicherungsDateiname(jetzt = new Date(), endung = 'json'): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `Training-Sicherung-${jetzt.getFullYear()}-${p(jetzt.getMonth() + 1)}-${p(jetzt.getDate())}.${endung}`;
}
