import { useState } from 'react';

export interface Punkt {
  /** Zeitpunkt in Millisekunden. */
  x: number;
  y: number;
  /** Datum für die Anzeige. */
  tag: string;
  /** Wert für die Anzeige, z. B. "40 kg × 10". */
  text: string;
}

const B = 340, H = 170, L = 38, R = 14, O = 12, U = 24;

/** Runde Achsenwerte (höchstens 4), die den Bereich abdecken. */
function achse(min: number, max: number): number[] {
  const spanne = Math.max(max - min, 1);
  const zehner = 10 ** Math.floor(Math.log10(spanne / 3));
  const schritt = [1, 2, 5, 10].map((f) => f * zehner).find((s) => spanne / s <= 3) ?? 10 * zehner;
  const von = Math.floor(min / schritt) * schritt;
  const werte = [von];
  while (werte.at(-1)! < max - 1e-9) werte.push(Math.round((werte.at(-1)! + schritt) * 100) / 100);
  if (werte.length === 1) werte.push(von + schritt);
  return werte;
}

/** Linie über die Zeit. `roh` sind blasse Einzelwerte hinter der Linie. Antippen zeigt den nächsten Wert. */
export function Kurve({ name, punkte, roh = [] }: { name: string; punkte: Punkt[]; roh?: { x: number; y: number }[] }) {
  const [gewaehlt, setGewaehlt] = useState<number>();
  if (!punkte.length) return null;
  const alleY = [...punkte, ...roh].map((p) => p.y);
  const teile = achse(Math.min(...alleY), Math.max(...alleY));
  const [y0, y1] = [teile[0], teile.at(-1)!];
  const xs = [...punkte, ...roh].map((p) => p.x);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const px = (x: number) => (x1 === x0 ? (L + B - R) / 2 : L + ((x - x0) / (x1 - x0)) * (B - L - R));
  const py = (y: number) => H - U - ((y - y0) / (y1 - y0)) * (H - U - O);
  const i = Math.min(gewaehlt ?? punkte.length - 1, punkte.length - 1);
  const p = punkte[i];

  function waehlen(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * B;
    let best = 0;
    punkte.forEach((q, k) => {
      if (Math.abs(px(q.x) - x) < Math.abs(px(punkte[best].x) - x)) best = k;
    });
    setGewaehlt(best);
  }

  return (
    <figure className="kurve">
      <figcaption aria-live="polite"><strong>{p.text}</strong> <span className="leise">{p.tag}</span></figcaption>
      <svg
        viewBox={`0 0 ${B} ${H}`}
        role="img"
        aria-label={`${name}: ${punkte.length} Werte, zuletzt ${punkte.at(-1)!.text}`}
        onPointerDown={waehlen}
        onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && waehlen(e)}
      >
        {teile.map((t) => (
          <g key={t}>
            <line className="gitter" x1={L} x2={B - R} y1={py(t)} y2={py(t)} />
            <text x={L - 6} y={py(t) + 4} textAnchor="end">{t.toLocaleString('de-DE')}</text>
          </g>
        ))}
        <text x={L} y={H - 6}>{punkte[0].tag}</text>
        {punkte.length > 1 && <text x={B - R} y={H - 6} textAnchor="end">{punkte.at(-1)!.tag}</text>}
        {roh.map((r, k) => <circle key={k} className="roh" cx={px(r.x)} cy={py(r.y)} r={2.5} />)}
        <line className="faden" x1={px(p.x)} x2={px(p.x)} y1={O} y2={H - U} />
        <polyline points={punkte.map((q) => `${px(q.x)},${py(q.y)}`).join(' ')} />
        <circle className="punkt" cx={px(p.x)} cy={py(p.y)} r={5} />
      </svg>
      <details>
        <summary className="leise">Alle Werte ▾</summary>
        <ul className="liste">
          {punkte.toReversed().map((q) => <li key={q.x}><span className="leise">{q.tag}</span><span>{q.text}</span></li>)}
        </ul>
      </details>
    </figure>
  );
}
