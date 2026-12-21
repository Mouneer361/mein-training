import { BILDER } from '../data/bilder';

/** Anfang und Ende der Bewegung als Zeichnung; ohne Bild erscheint nichts. */
export function UebungBild({ id, name }: { id: string; name: string }) {
  const anzahl = BILDER[id] ?? 0;
  if (!anzahl) return null;
  return (
    <div className="bilder">
      {Array.from({ length: anzahl }, (_, i) => (
        <img key={i} src={`./uebungen/${id}-${i + 1}.webp`} alt={`${name}, Bild ${i + 1}`} width={300} height={300} loading="lazy" />
      ))}
    </div>
  );
}

export const MiniBild = ({ id }: { id: string }) =>
  BILDER[id] ? <img className="mini" src={`./uebungen/${id}-1.webp`} alt="" width={44} height={44} loading="lazy" /> : <span className="mini" />;
