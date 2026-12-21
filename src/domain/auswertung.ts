// Auswertungen aus den eingetragenen Sätzen – ohne Datenbank und Oberfläche.
import { tagDatum, tagPlus } from './datum';
import { gewichtsSchnitt } from './ernaehrung';
import { arbeitsgewicht, aufStufe, e1rm, fmtKg } from './progression';
import { noetigeSaetze } from './training';
import type { KoerperEintrag, LaufEintrag, Muskel, PlanUebung, Satz, Training, Uebung } from './types';

/** Richtwert aus der Forschung: ab etwa 10 Sätzen pro Muskel und Woche. */
export const SAETZE_ZIEL = 10;

/** Arbeitssätze pro Muskel. Hauptmuskel zählt ganz, Nebenmuskeln halb, links + rechts zusammen als ein Satz. */
export function saetzeProMuskel(saetze: Satz[], nachId: Map<string, Uebung>): Map<Muskel, number> {
  const summe = new Map<Muskel, number>();
  const plus = (m: Muskel, n: number) => summe.set(m, (summe.get(m) ?? 0) + n);
  for (const s of saetze) {
    const u = nachId.get(s.uebungId);
    if (!u || s.aufwaermen) continue;
    const n = u.einseitig ? 0.5 : 1;
    plus(u.hauptmuskel, n);
    for (const m of u.nebenmuskeln) plus(m, n / 2);
  }
  return summe;
}

/** Nur zum Vergleichen von Sätzen mit und ohne Zusatzgewicht; wird nie angezeigt. */
const KOERPER_BASIS = 80;

function leistung(u: Pick<Uebung, 'art'>, s: Pick<Satz, 'gewichtKg' | 'wdh'>): number {
  if (u.art === 'zeit') return s.wdh * (1 + s.gewichtKg / 100);
  return e1rm(s.gewichtKg + (u.art === 'koerpergewicht' ? KOERPER_BASIS : 0), s.wdh);
}

export interface Einheit {
  trainingId: number;
  zeit: string;
  bester: Satz;
  /** Vergleichswert des besten Satzes. */
  wert: number;
  gewichtKg: number;
}

/** Eine Zeile pro Training, älteste zuerst. */
export function einheiten(u: Pick<Uebung, 'art'>, saetze: Satz[]): Einheit[] {
  const gruppen = new Map<number, Satz[]>();
  for (const s of saetze) {
    if (!s.aufwaermen) gruppen.set(s.trainingId, [...(gruppen.get(s.trainingId) ?? []), s]);
  }
  return [...gruppen]
    .map(([trainingId, l]) => {
      const bester = l.reduce((a, b) => (leistung(u, b) > leistung(u, a) ? b : a));
      return { trainingId, zeit: l[0].zeit, bester, wert: leistung(u, bester), gewichtKg: arbeitsgewicht(l) };
    })
    .sort((a, b) => a.zeit.localeCompare(b.zeit));
}

const STILL_NACH = 4;

/**
 * Leichteres Gewicht zum neuen Anlaufen, wenn die letzten 4 Trainings nicht besser waren als davor.
 * Nach einem leichteren Neustart (mind. 7 % weniger) beginnt die Zählung von vorn.
 */
export function neuAnlaufen(u: Uebung, saetze: Satz[]): number | undefined {
  if (u.art !== 'gewicht') return undefined;
  let liste = einheiten(u, saetze);
  const neustart = liste.findLastIndex((e, i) => i > 0 && e.gewichtKg <= liste[i - 1].gewichtKg * 0.93);
  if (neustart > 0) liste = liste.slice(neustart);
  if (liste.length <= STILL_NACH) return undefined;
  const vorher = Math.max(...liste.slice(0, -STILL_NACH).map((e) => e.wert));
  if (liste.slice(-STILL_NACH).some((e) => e.wert > vorher + 0.01)) return undefined;
  const jetzt = liste.at(-1)!.gewichtKg;
  const neu = aufStufe(jetzt * 0.9, u);
  return neu > 0 && neu < jetzt ? neu : undefined;
}

/** Bestwerte von heute im Vergleich zu allem davor. Beim allerersten Mal gibt es keinen Rekord. */
export function rekorde(u: Pick<Uebung, 'art'>, frueher: Satz[], heute: Satz[]): Map<number, string> {
  const erg = new Map<number, string>();
  const bisher = frueher.filter((s) => !s.aufwaermen);
  if (!bisher.length) return erg;
  for (const s of heute.filter((x) => !x.aufwaermen).sort((a, b) => a.nr - b.nr)) {
    const schwerstes = Math.max(...bisher.map((x) => x.gewichtKg));
    const gleich = bisher.some((x) => x.gewichtKg === s.gewichtKg);
    const wdhBisher = Math.max(0, ...bisher.filter((x) => x.gewichtKg >= s.gewichtKg).map((x) => x.wdh));
    const einheit = u.art === 'zeit' ? 'Sek.' : 'Wdh.';
    const plus = u.art === 'koerpergewicht' ? '+' : '';
    if (s.gewichtKg > schwerstes) erg.set(s.id!, `Bestwert: ${plus}${fmtKg(s.gewichtKg)} kg`);
    else if (gleich && s.wdh > wdhBisher) {
      erg.set(s.id!, `Bestwert: ${s.wdh} ${einheit}${s.gewichtKg > 0 ? ` mit ${plus}${fmtKg(s.gewichtKg)} kg` : ''}`);
    }
    bisher.push(s);
  }
  return erg;
}

/** Grobe Trainingsdauer in Minuten, auf 5 gerundet. */
export function geschaetzteMinuten(liste: PlanUebung[], nachId: Map<string, Uebung>, pause: (u: Uebung, p: PlanUebung) => number): number {
  let sek = 300;
  for (const p of liste) {
    const u = nachId.get(p.uebungId);
    if (!u) continue;
    sek += 60 + noetigeSaetze(p, u) * (u.art === 'zeit' ? p.wdhMax : 40) + p.saetze * pause(u, p);
  }
  return Math.max(5, Math.round(sek / 300) * 5);
}

/** Leichte Sätze vor schweren Übungen. */
export function aufwaermSaetze(u: Uebung, gewichtKg: number | undefined, pauseSek: number): { gewichtKg: number; wdh: number }[] {
  if (u.art !== 'gewicht' || pauseSek < 120 || gewichtKg == null || gewichtKg < 20) return [];
  const stufen = [{ gewichtKg: aufStufe(gewichtKg * 0.5, u), wdh: 8 }, { gewichtKg: aufStufe(gewichtKg * 0.75, u), wdh: 4 }];
  return stufen.filter((s, i) => s.gewichtKg > 0 && s.gewichtKg < gewichtKg && s.gewichtKg !== stufen[i - 1]?.gewichtKg);
}

export interface Wochenblick {
  studio: number;
  zuhause: number;
  muskeln: Map<Muskel, number>;
  /** 7-Tage-Schnitt am Ende der Woche und eine Woche davor. */
  gewicht?: number;
  gewichtVorher?: number;
  laufMin: number;
  schritte: number;
  /** Schnitt der Tage, an denen Essen eingetragen wurde. */
  eiweissProTag?: number;
  essenTage: number;
}

export function wochenblick(
  montag: Date,
  d: { trainings: Training[]; saetze: Satz[]; nachId: Map<string, Uebung>; koerper: KoerperEintrag[]; laufen: LaufEintrag[]; essen: { datum: string; eiweissG: number }[] },
): Wochenblick {
  const von = tagDatum(montag);
  const bis = tagPlus(von, 6);
  const drin = (datum: string) => datum >= von && datum <= bis;
  const trainings = d.trainings.filter((t) => t.ende && drin(tagDatum(new Date(t.start))));
  const ids = new Set(trainings.map((t) => t.id));
  const laufen = d.laufen.filter((l) => drin(l.datum));
  const essen = d.essen.filter((e) => drin(e.datum));
  const essenTage = new Set(essen.map((e) => e.datum)).size;
  return {
    studio: trainings.filter((t) => t.ort === 'studio').length,
    zuhause: trainings.filter((t) => t.ort === 'zuhause').length,
    muskeln: saetzeProMuskel(d.saetze.filter((s) => ids.has(s.trainingId)), d.nachId),
    gewicht: gewichtsSchnitt(d.koerper, bis),
    gewichtVorher: gewichtsSchnitt(d.koerper, tagPlus(bis, -7)),
    laufMin: laufen.reduce((a, l) => a + (l.minuten ?? 0), 0),
    schritte: laufen.reduce((a, l) => a + (l.schritte ?? 0), 0),
    eiweissProTag: essenTage ? essen.reduce((a, e) => a + e.eiweissG, 0) / essenTage : undefined,
    essenTage,
  };
}
