import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { datumKurz, tagDatum } from '../domain/datum';
import type { Foto } from '../domain/types';
import { dateiTeilen } from '../geraet/sichern';

/** Verkleinert das Bild. Dabei fallen auch Ort und andere Zusatzdaten der Kamera weg. */
async function verkleinern(datei: File): Promise<Blob> {
  const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' });
  const f = Math.min(1, 1280 / Math.max(bild.width, bild.height));
  const flaeche = document.createElement('canvas');
  flaeche.width = Math.round(bild.width * f);
  flaeche.height = Math.round(bild.height * f);
  flaeche.getContext('2d')!.drawImage(bild, 0, 0, flaeche.width, flaeche.height);
  bild.close();
  return new Promise((ok, nein) => flaeche.toBlob((b) => (b ? ok(b) : nein(new Error('Bild nicht lesbar'))), 'image/jpeg', 0.82));
}

/** Freiwillig und zugeklappt. Bilder werden erst beim Aufklappen geladen. */
export function Fotos() {
  const [offen, setOffen] = useState(false);
  return (
    <details className="karte" onToggle={(e) => e.target === e.currentTarget && setOffen(e.currentTarget.open)}>
      <summary><strong>Fortschrittsfotos</strong><span className="leise">freiwillig</span></summary>
      {offen && <Liste />}
    </details>
  );
}

function Liste() {
  const [fehler, setFehler] = useState('');
  const wahl = useRef<HTMLInputElement>(null);
  const fotos = useLiveQuery(() => db.fotos.orderBy('datum').toArray(), []);
  async function dazu(datei?: File) {
    if (!datei) return;
    try {
      await db.fotos.add({ datum: tagDatum(), bild: await verkleinern(datei) });
      setFehler('');
    } catch {
      setFehler('Das Foto konnte nicht gespeichert werden.');
    } finally {
      if (wahl.current) wahl.current.value = '';
    }
  }
  return (
    <>
      <p className="leise">Bleiben nur in dieser App auf dem Handy. Sie sind <strong>nicht in der Sicherung</strong>. Tipp: alle 4 Wochen, gleiches Licht, gleicher Abstand.</p>
      <div className="knoepfe"><button type="button" className="knopf zweit" onClick={() => wahl.current?.click()}>Foto hinzufügen</button></div>
      <input ref={wahl} type="file" accept="image/*" hidden onChange={(e) => void dazu(e.target.files?.[0])} />
      {fehler && <p className="warnung" role="alert">{fehler}</p>}
      <div className="fotos">{fotos?.map((f) => <Einzeln key={f.id} foto={f} />)}</div>
    </>
  );
}

function Einzeln({ foto }: { foto: Foto }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const u = URL.createObjectURL(foto.bild);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [foto.bild]);
  return (
    <figure>
      {url && <img src={url} alt={`Foto vom ${datumKurz(foto.datum)}`} />}
      <figcaption className="leise">{datumKurz(foto.datum)}</figcaption>
      <div className="reihe">
        <button type="button" className="knopf zweit klein" onClick={() => void dateiTeilen(new File([foto.bild], `Foto-${foto.datum}.jpg`, { type: 'image/jpeg' }))}>Teilen</button>
        <button type="button" className="knopf gefahr klein" onClick={() => confirm('Dieses Foto löschen?') && void db.fotos.delete(foto.id!)}>Löschen</button>
      </div>
    </figure>
  );
}
