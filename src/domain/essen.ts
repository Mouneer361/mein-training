import { tagPlus, tageZwischen } from './datum';
import type { EssenEintrag, KoerperEintrag, Ziel } from './types';

/** Werte je 100 g. */
export interface Lebensmittel {
  name: string;
  kcal: number;
  eiweissG: number;
  kohlenhydrateG?: number;
  fettG?: number;
}

type Werte = Omit<EssenEintrag, 'id' | 'datum'>;
const eins = (x: number) => Math.round(x * 10) / 10;

export function portion(l: Lebensmittel, gramm: number): Werte {
  const f = gramm / 100;
  return {
    name: `${l.name} ${gramm} g`,
    kcal: Math.round(l.kcal * f),
    eiweissG: eins(l.eiweissG * f),
    ...(l.kohlenhydrateG != null ? { kohlenhydrateG: eins(l.kohlenhydrateG * f) } : {}),
    ...(l.fettG != null ? { fettG: eins(l.fettG * f) } : {}),
  };
}

export function summe(liste: Pick<EssenEintrag, 'kcal' | 'eiweissG'>[]): { kcal: number; eiweissG: number } {
  return { kcal: liste.reduce((a, e) => a + e.kcal, 0), eiweissG: eins(liste.reduce((a, e) => a + e.eiweissG, 0)) };
}

/** Alle Wörter müssen vorkommen. Treffer am Anfang und kurze Namen zuerst. */
export function lebensmittelSuchen(liste: Lebensmittel[], suche: string, hoechstens = 30): Lebensmittel[] {
  const worte = suche.toLowerCase().split(/\s+/).filter(Boolean);
  if (!worte.length) return [];
  const rang = (n: string) => (n.startsWith(worte[0]) ? 0 : n.includes(` ${worte[0]}`) ? 1 : 2);
  return liste
    .map((l) => ({ l, n: l.name.toLowerCase() }))
    .filter(({ n }) => worte.every((w) => n.includes(w)))
    .sort((a, b) => rang(a.n) - rang(b.n) || a.n.length - b.n.length)
    .slice(0, hoechstens)
    .map(({ l }) => l);
}

/** Liest die Antwort von Open Food Facts. undefined = Produkt ohne brauchbare Werte. */
export function produktLesen(antwort: unknown): Lebensmittel | undefined {
  const p = (antwort as { product?: Record<string, unknown> } | undefined)?.product;
  if (!p) return undefined;
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  const zahl = (k: string, max: number) => {
    const x = Number(n[k]);
    return n[k] != null && n[k] !== '' && Number.isFinite(x) && x >= 0 && x <= max ? eins(x) : undefined;
  };
  const kcal = zahl('energy-kcal_100g', 950);
  const eiweissG = zahl('proteins_100g', 100);
  if (kcal == null || eiweissG == null) return undefined;
  const text = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
  const name = text(p.product_name_de) || text(p.product_name) || 'Produkt';
  const marke = text(p.brands).split(',')[0];
  return {
    name: (marke && !name.includes(marke) ? `${marke} ${name}` : name).slice(0, 70),
    kcal,
    eiweissG,
    kohlenhydrateG: zahl('carbohydrates_100g', 100),
    fettG: zahl('fat_100g', 100),
  };
}

const KCAL_PRO_KG = 7700;
const ZEITRAUM = 21;

/**
 * Tatsächlicher Tagesverbrauch aus Gewichtsverlauf und eingetragenen Kalorien der letzten 3 Wochen.
 * undefined, solange zu wenig eingetragen ist.
 */
export function verbrauchSchaetzen(
  koerper: Pick<KoerperEintrag, 'datum' | 'gewichtKg'>[],
  essen: Pick<EssenEintrag, 'datum' | 'kcal'>[],
  heute: string,
): number | undefined {
  const von = tagPlus(heute, -ZEITRAUM);
  const tage = new Map<string, number>();
  // Heute ist noch nicht zu Ende gegessen und zählt nicht mit.
  for (const e of essen) if (e.datum >= von && e.datum < heute) tage.set(e.datum, (tage.get(e.datum) ?? 0) + e.kcal);
  const ganze = [...tage.values()].filter((k) => k >= 1000);
  const punkte = koerper
    .filter((k) => k.gewichtKg != null && k.datum >= von && k.datum <= heute)
    .map((k) => ({ x: tageZwischen(von, k.datum), y: k.gewichtKg! }));
  const xs = punkte.map((p) => p.x);
  if (ganze.length < 10 || punkte.length < 5 || Math.max(...xs) - Math.min(...xs) < 13) return undefined;
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = punkte.reduce((a, p) => a + p.y, 0) / punkte.length;
  const steigung = punkte.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const verbrauch = ganze.reduce((a, b) => a + b, 0) / ganze.length - steigung * KCAL_PRO_KG;
  return verbrauch >= 1500 && verbrauch <= 5000 ? Math.round(verbrauch / 50) * 50 : undefined;
}

/** Neues Kalorienziel aus dem gemessenen Verbrauch, höchstens 200 kcal auf einmal geändert. */
export function kcalZielAnpassen(verbrauch: number, ziel: Ziel, bisher: number): number {
  const neu = verbrauch + (ziel === 'abnehmen' ? -450 : ziel === 'aufbauen' ? 250 : 0);
  return Math.max(1600, Math.min(bisher + 200, Math.max(bisher - 200, neu)));
}
