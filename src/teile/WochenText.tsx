import { SAETZE_ZIEL, type Wochenblick } from '../domain/auswertung';
import { fmtKg } from '../domain/progression';

const eine = (x: number) => fmtKg(Math.round(x * 10) / 10);

/** Die Woche in vier kurzen Zeilen. */
export function WochenText({ blick: b }: { blick: Wochenblick }) {
  const brust = Math.round((b.muskeln.get('brust') ?? 0) * 2) / 2;
  const diff = b.gewicht != null && b.gewichtVorher != null ? Math.round((b.gewicht - b.gewichtVorher) * 10) / 10 : undefined;
  return (
    <ul className="liste oben">
      <li><span>Trainings</span><span>{b.studio} × Studio, {b.zuhause} × zu Hause</span></li>
      <li><span>Brust</span><span>{fmtKg(brust)} {brust === 1 ? 'Satz' : 'Sätze'}{brust >= SAETZE_ZIEL ? ' ✓' : ''}</span></li>
      <li>
        <span>Gewicht (7-Tage-Schnitt)</span>
        <span>{b.gewicht == null ? '–' : `${eine(b.gewicht)} kg`}{diff != null && <span className="leise"> ({diff > 0 ? '+' : diff < 0 ? '−' : '±'}{fmtKg(Math.abs(diff))})</span>}</span>
      </li>
      <li><span>Laufpad</span><span>{b.laufMin || b.schritte ? [b.laufMin && `${b.laufMin} Min.`, b.schritte && `${b.schritte.toLocaleString('de-DE')} Schritte`].filter(Boolean).join(', ') : '–'}</span></li>
      <li><span>Eiweiß pro Tag</span><span>{b.eiweissProTag == null ? '–' : <>{Math.round(b.eiweissProTag)} g <span className="leise">({b.essenTage} {b.essenTage === 1 ? 'Tag' : 'Tage'})</span></>}</span></li>
    </ul>
  );
}
