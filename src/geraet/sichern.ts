import { db } from '../db/db';
import { hatDaten, sicherungErstellen, sicherungsDateiname } from '../db/sicherung';

function herunterladen(inhalt: Blob, name: string) {
  const url = URL.createObjectURL(inhalt);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Öffnet das Teilen-Menü. false = Gerät kann es nicht, 'abbruch' = Nutzer hat abgebrochen. */
export async function dateiTeilen(datei: File): Promise<boolean | 'abbruch'> {
  if (!navigator.canShare?.({ files: [datei] })) return false;
  try {
    await navigator.share({ files: [datei], title: datei.name });
    return true;
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'abbruch' : false;
  }
}

/** Sichert alle Daten und gibt eine Meldung für den Nutzer zurück. */
export async function sichern(art: 'teilen' | 'datei'): Promise<string> {
  if (!(await hatDaten(db))) return 'Es gibt noch nichts zu sichern.';
  const inhalt = JSON.stringify(await sicherungErstellen(db));
  let meldung = 'Sicherung gespeichert (Ordner „Downloads“).';
  // Android teilt keine .json-Dateien, deshalb derselbe Inhalt als .txt.
  const geteilt = art === 'teilen' && (await dateiTeilen(new File([inhalt], sicherungsDateiname(new Date(), 'txt'), { type: 'text/plain' })));
  if (geteilt === 'abbruch') return 'Abgebrochen, nichts gesichert.';
  if (geteilt) meldung = 'Sicherung weitergegeben. Schau kurz nach, ob die Datei am Ziel angekommen ist.';
  else herunterladen(new Blob([inhalt], { type: 'application/json' }), sicherungsDateiname());
  await db.einstellungen.update('ich', { letzteSicherung: new Date().toISOString() });
  return meldung;
}
