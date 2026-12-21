import { useEffect, useState } from 'react';
import { BILDER } from '../data/bilder';

type Sammlung = Record<string, string[]>;
let sammlung: Sammlung | undefined;
let laden: Promise<Sammlung> | undefined;

/** Alle Zeichnungen stecken in einer Datei: Einzeln bräuchte jedes App-Update über 130 Abrufe nacheinander. */
function useBilder(id: string): string[] | undefined {
  const [da, setDa] = useState(sammlung);
  useEffect(() => {
    if (da || !BILDER[id]) return;
    let weg = false;
    laden ??= fetch('./uebungen/bilder.json').then((r) => (r.ok ? (r.json() as Promise<Sammlung>) : Promise.reject(new Error(String(r.status)))));
    laden.then(
      (s) => {
        sammlung = s;
        if (!weg) setDa(s);
      },
      () => (laden = undefined),
    );
    return () => {
      weg = true;
    };
  }, [da, id]);
  return da?.[id];
}

/** Anfang und Ende der Bewegung als Zeichnung; ohne Bild erscheint nichts. */
export function UebungBild({ id, name }: { id: string; name: string }) {
  const bilder = useBilder(id);
  if (!BILDER[id]) return null;
  return (
    <div className="bilder">
      {Array.from({ length: BILDER[id] }, (_, i) =>
        bilder?.[i] ? <img key={i} src={bilder[i]} alt={`${name}, Bild ${i + 1}`} width={300} height={300} /> : <span key={i} />,
      )}
    </div>
  );
}

export function MiniBild({ id }: { id: string }) {
  const bild = useBilder(id)?.[0];
  return bild ? <img className="mini" src={bild} alt="" width={44} height={44} /> : <span className="mini" />;
}
