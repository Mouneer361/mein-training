import type { PlanUebung, Satz, Uebung } from './types';

/** Geschätztes Maximalgewicht für 1 Wiederholung (Epley-Formel). */
export function e1rm(gewichtKg: number, wdh: number): number {
  if (wdh <= 0 || gewichtKg <= 0) return 0;
  if (wdh === 1) return gewichtKg;
  return gewichtKg * (1 + wdh / 30);
}

/** Gegen Rechenreste wie 7,300000001. Rundet NICHT auf Hantelschritte: 15 kg + 2 kg sind 17 kg. */
const glatt = (kg: number) => Math.round(kg * 100) / 100;

/** Nächstes Gewicht nach oben. Mit `maxKg` nur Stufen, die es an der Hantel wirklich gibt. */
export function schwerer(kg: number, u: Pick<Uebung, 'schrittKg' | 'maxKg'>): number {
  if (u.maxKg == null) return glatt(kg + u.schrittKg);
  return Math.min(u.maxKg, glatt((Math.floor(kg / u.schrittKg + 1e-6) + 1) * u.schrittKg));
}

/** Nächstes Gewicht nach unten, nie unter 0. */
export function leichter(kg: number, u: Pick<Uebung, 'schrittKg' | 'maxKg'>): number {
  if (u.maxKg == null) return glatt(Math.max(0, kg - u.schrittKg));
  return glatt(Math.max(0, (Math.ceil(kg / u.schrittKg - 1e-6) - 1) * u.schrittKg));
}

/** Zielangabe für die Anzeige, z. B. "2 × 30–45 Sek. je Seite". */
export function zielText(
  plan: Pick<PlanUebung, 'saetze' | 'wdhMin' | 'wdhMax'>,
  uebung?: Pick<Uebung, 'art' | 'einseitig'>,
): string {
  const einheit = uebung?.art === 'zeit' ? 'Sek.' : 'Wdh.';
  return `${plan.saetze} × ${plan.wdhMin}–${plan.wdhMax} ${einheit}${uebung?.einseitig ? ' je Seite' : ''}`;
}

export interface Vorschlag {
  gewichtKg: number;
  wdhMin: number;
  wdhMax: number;
  grund: 'erstesMal' | 'steigern' | 'wdhSteigern' | 'halten' | 'leichter';
  text: string;
}

/**
 * Das Gewicht, mit dem wirklich gearbeitet wurde: das häufigste, bei Gleichstand das zuletzt benutzte.
 * So zählt nach einem Testlauf 30–35–40–35 kg die 35 und nicht der zu schwere Versuch.
 */
export function arbeitsgewicht(saetze: Pick<Satz, 'gewichtKg'>[]): number {
  const anzahl = new Map<number, number>();
  for (const s of saetze) anzahl.set(s.gewichtKg, (anzahl.get(s.gewichtKg) ?? 0) + 1);
  const meiste = Math.max(0, ...anzahl.values());
  return saetze.findLast((s) => anzahl.get(s.gewichtKg) === meiste)?.gewichtKg ?? 0;
}

/**
 * Doppelte Progression:
 * - alle Arbeitssätze an der oberen Grenze -> Gewicht um einen Schritt erhöhen
 * - sonst gleiches Gewicht, mehr Wiederholungen
 * - deutlich unter der unteren Grenze -> einen Schritt leichter
 *   (ohne Zusatzgewicht geht das nicht -> leichtere Variante empfehlen)
 * Einseitige Übungen werden je Seite eingetragen, brauchen also doppelt so viele Sätze.
 * `letzteSaetze` = Arbeitssätze (ohne Aufwärmen) der letzten Einheit dieser Übung.
 */
export function naechsterVorschlag(
  uebung: Pick<Uebung, 'schrittKg' | 'art'> & Partial<Pick<Uebung, 'einseitig' | 'maxKg'>>,
  plan: Pick<PlanUebung, 'saetze' | 'wdhMin' | 'wdhMax'>,
  letzteSaetze: Pick<Satz, 'gewichtKg' | 'wdh' | 'aufwaermen'>[],
): Vorschlag {
  const arbeit = letzteSaetze.filter((s) => !s.aufwaermen);
  const basis = { wdhMin: plan.wdhMin, wdhMax: plan.wdhMax };
  const einheit = uebung.art === 'zeit' ? 'Sek.' : 'Wdh.';

  if (arbeit.length === 0) {
    return {
      ...basis,
      gewichtKg: 0,
      grund: 'erstesMal',
      text: `Erstes Mal: Wähle ein Gewicht, mit dem ${plan.wdhMin}–${plan.wdhMax} ${einheit} sauber gehen und noch 2–3 übrig bleiben.`,
    };
  }

  const gewicht = arbeitsgewicht(arbeit);
  const top = arbeit.filter((s) => s.gewichtKg === gewicht);
  const noetig = plan.saetze * (uebung.einseitig ? 2 : 1);
  const alleOben = top.length >= noetig && top.every((s) => s.wdh >= plan.wdhMax);
  const zuSchwer = top.every((s) => s.wdh < plan.wdhMin - 1);

  if (uebung.art === 'zeit' || uebung.schrittKg <= 0) {
    return alleOben
      ? { ...basis, gewichtKg: gewicht, grund: 'halten', text: `Ziel erreicht. Halte ${plan.wdhMax} ${einheit} oder wähle eine schwerere Variante.` }
      : { ...basis, gewichtKg: gewicht, grund: 'wdhSteigern', text: `Versuche pro Satz etwas mehr als letztes Mal.` };
  }

  if (alleOben) {
    if (uebung.maxKg != null && gewicht >= uebung.maxKg) {
      return { ...basis, gewichtKg: gewicht, grund: 'halten', text: `Schwerste Stufe (${fmtKg(gewicht)} kg) geschafft: langsamer absenken oder mehr als ${plan.wdhMax} ${einheit}` };
    }
    const neu = schwerer(gewicht, uebung);
    if (uebung.art === 'koerpergewicht') {
      return { ...basis, gewichtKg: neu, grund: 'steigern', text: `Alle Sätze geschafft – heute ${fmtKg(neu)} kg Zusatzgewicht oder eine schwerere Variante.` };
    }
    return { ...basis, gewichtKg: neu, grund: 'steigern', text: `Alle Sätze geschafft – heute ${fmtKg(neu)} kg (+${fmtKg(neu - gewicht)}).` };
  }
  if (gewicht <= 0) {
    return {
      ...basis,
      gewichtKg: 0,
      grund: 'wdhSteigern',
      text: zuSchwer
        ? `Noch unter dem Ziel von ${plan.wdhMin} ${einheit}: leichtere Variante nehmen (z. B. mit Band oder nur langsam ablassen) oder pro Satz 1 ${einheit} mehr.`
        : `In jedem Satz 1 ${einheit} mehr anpeilen.`,
    };
  }
  if (zuSchwer) {
    const neu = leichter(gewicht, uebung);
    return { ...basis, gewichtKg: neu, grund: 'leichter', text: `Letztes Mal zu schwer – heute ${fmtKg(neu)} kg und sauber ${plan.wdhMin}+ ${einheit}` };
  }
  return { ...basis, gewichtKg: gewicht, grund: 'wdhSteigern', text: `Gleiches Gewicht (${fmtKg(gewicht)} kg), in jedem Satz 1 ${einheit} mehr anpeilen.` };
}

export function fmtKg(kg: number): string {
  return (Math.round(kg * 100) / 100).toLocaleString('de-DE');
}

/**
 * Bester Satz einer Liste nach geschätztem Maximalgewicht, bei Gleichstand nach Wiederholungen.
 * Bei Körpergewichts-Übungen `koerpergewichtKg` mitgeben, damit Sätze mit und ohne Zusatzgewicht vergleichbar sind.
 */
export function besterSatz<T extends Pick<Satz, 'gewichtKg' | 'wdh' | 'aufwaermen'>>(
  saetze: T[],
  koerpergewichtKg = 0,
): T | undefined {
  const wert = (s: T) => e1rm(s.gewichtKg + koerpergewichtKg, s.wdh);
  let best: T | undefined;
  for (const s of saetze) {
    if (s.aufwaermen) continue;
    if (!best || wert(s) > wert(best) || (wert(s) === wert(best) && s.wdh > best.wdh)) best = s;
  }
  return best;
}
