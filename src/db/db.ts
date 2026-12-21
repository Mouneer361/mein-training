import Dexie, { type Table } from 'dexie';
import type {
  Einstellungen,
  EssenEintrag,
  EssenVorlage,
  KoerperEintrag,
  Plan,
  Satz,
  Training,
  Uebung,
} from '../domain/types';

/**
 * Lokale Datenbank (IndexedDB) – liegt nur auf dem Gerät.
 * WICHTIG: Bestehende Versionen nie ändern. Für Änderungen eine neue
 * `this.version(n+1)` mit `.upgrade(...)` ergänzen, sonst gehen Daten verloren.
 */
export class FitnessDB extends Dexie {
  uebungen!: Table<Uebung, string>;
  plaene!: Table<Plan, string>;
  trainings!: Table<Training, number>;
  saetze!: Table<Satz, number>;
  koerper!: Table<KoerperEintrag, number>;
  essen!: Table<EssenEintrag, number>;
  essenVorlagen!: Table<EssenVorlage, number>;
  einstellungen!: Table<Einstellungen, string>;

  constructor(name = 'fitness') {
    super(name);
    this.version(1).stores({
      uebungen: 'id, hauptmuskel',
      plaene: 'id',
      trainings: '++id, start, planTagId',
      saetze: '++id, trainingId, uebungId, [uebungId+trainingId]',
      koerper: '++id, &datum',
      essen: '++id, datum',
      essenVorlagen: '++id, name',
      einstellungen: 'id',
    });
  }
}

export const db = new FitnessDB();

export const STANDARD_EINSTELLUNGEN: Einstellungen = {
  id: 'ich',
  ziel: 'abnehmen',
  standardPauseSek: 120,
};

/**
 * Füllt Übungen und Plan-Vorlagen beim ersten Start und ergänzt später neu
 * hinzugekommene Stammdaten. Eigene Übungen und geänderte Pläne bleiben unberührt.
 */
export async function stammdatenEinspielen(
  d: FitnessDB,
  uebungen: Uebung[],
  plaene: Plan[],
): Promise<void> {
  await d.transaction('rw', d.uebungen, d.plaene, d.einstellungen, async () => {
    const vorhandeneUebungen = new Set(await d.uebungen.toCollection().primaryKeys());
    const neueUebungen = uebungen.filter((u) => !vorhandeneUebungen.has(u.id));
    if (neueUebungen.length) await d.uebungen.bulkAdd(neueUebungen);

    const vorhandenePlaene = new Set(await d.plaene.toCollection().primaryKeys());
    const neuePlaene = plaene.filter((p) => !vorhandenePlaene.has(p.id));
    if (neuePlaene.length) await d.plaene.bulkAdd(neuePlaene);

    if (!(await d.einstellungen.get('ich'))) {
      await d.einstellungen.add({ ...STANDARD_EINSTELLUNGEN, aktiverPlanId: plaene[0]?.id });
    }
  });
}

/** Bittet den Browser, die Daten nicht von selbst zu löschen (bei wenig Speicher). */
export async function speicherSichern(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
    return navigator.storage.persist();
  }
  return false;
}
