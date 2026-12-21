import { KOERPER } from '../data/koerper';
import { SAETZE_ZIEL } from '../domain/auswertung';
import type { Muskel } from '../domain/types';

const stufe = (n: number) => (n <= 0 ? 0 : n < 5 ? 1 : n < SAETZE_ZIEL ? 2 : 3);
const LEGENDE = ['keine', 'unter 5', '5 bis 9', `ab ${SAETZE_ZIEL}`];

export function Koerperkarte({ saetze }: { saetze: Map<Muskel, number> }) {
  return (
    <>
      <div className="koerper" role="img" aria-label="Körper von vorn und hinten, gefärbt nach Sätzen. Die Zahlen stehen in der Liste darunter.">
        {(['vorn', 'hinten'] as const).map((seite) => (
          <svg key={seite} viewBox={seite === 'vorn' ? '0 0 35 93' : '37 0 35 93'}>
            {KOERPER[seite].map((t, i) => <path key={i} d={t.d} className={t.muskel ? `s${stufe(saetze.get(t.muskel) ?? 0)}` : 'rest'} />)}
          </svg>
        ))}
      </div>
      <ul className="legende leise">{LEGENDE.map((t, i) => <li key={t}><i className={`s${i}`} />{t}</li>)}</ul>
    </>
  );
}
