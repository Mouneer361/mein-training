import type { FitnessDB } from './db';
import type { KoerperEintrag } from '../domain/types';

/** Trägt Werte für einen Tag ein; vorhandene andere Werte des Tages bleiben. */
export async function koerperSpeichern(d: FitnessDB, datum: string, werte: Pick<KoerperEintrag, 'gewichtKg' | 'bauchCm'>): Promise<void> {
  await d.transaction('rw', d.koerper, async () => {
    const da = await d.koerper.where('datum').equals(datum).first();
    if (da) await d.koerper.update(da.id!, werte);
    else await d.koerper.add({ datum, ...werte });
  });
}

/** Löscht einen Wert; ist der Tag danach leer, verschwindet er ganz. */
export async function koerperWertLoeschen(d: FitnessDB, id: number, feld: 'gewichtKg' | 'bauchCm'): Promise<void> {
  await d.transaction('rw', d.koerper, async () => {
    await d.koerper.update(id, { [feld]: undefined });
    const rest = await d.koerper.get(id);
    if (rest && rest.gewichtKg == null && rest.bauchCm == null && rest.brustCm == null && rest.armCm == null && !rest.notiz) await d.koerper.delete(id);
  });
}
