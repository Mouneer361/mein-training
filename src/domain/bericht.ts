// Austausch mit einer Chat-KI: Bericht als Text hinaus, Plan als JSON zurück. Beides nur von Hand.
import { MUSKEL_NAMEN } from '../data/namen';
import type { Einheit, Wochenblick } from './auswertung';
import { datumKurz } from './datum';
import { fmtKg, zielText } from './progression';
import { satzText } from './training';
import type { Ort, Plan, PlanTag, PlanUebung, Uebung } from './types';

export interface BerichtDaten {
  woche: Wochenblick;
  montag: string;
  plan?: Plan;
  uebungen: Uebung[];
  /** Verlauf je Übung, älteste zuerst. */
  verlauf: Map<string, Einheit[]>;
  /** Nur gesetzt, wenn der Nutzer es angehakt hat. */
  mitKoerper: boolean;
  beschwerden?: string[];
}

export function berichtText(b: BerichtDaten): string {
  const nachId = new Map(b.uebungen.map((u) => [u.id, u]));
  const z: string[] = [
    'Du bist mein Krafttrainer. Hier ist mein Wochenbericht aus meiner Trainings-App.',
    'Bewerte ihn kurz und einfach auf Deutsch: Was läuft gut, was soll ich nächste Woche ändern? Schwerpunkt ist die Brust. Die Zahlen hat die App berechnet, bitte nicht neu ausrechnen.',
    '',
    `Woche ab ${datumKurz(b.montag)}: ${b.woche.studio} × Studio, ${b.woche.zuhause} × zu Hause`,
    `Sätze pro Muskel: ${[...b.woche.muskeln].sort((x, y) => y[1] - x[1]).map(([m, n]) => `${MUSKEL_NAMEN[m]} ${fmtKg(n)}`).join(', ') || 'keine'}`,
  ];
  if (b.woche.laufMin || b.woche.schritte) z.push(`Laufpad: ${b.woche.laufMin} Min., ${b.woche.schritte.toLocaleString('de-DE')} Schritte`);
  if (b.woche.eiweissProTag != null) z.push(`Eiweiß: ${Math.round(b.woche.eiweissProTag)} g pro Tag (${b.woche.essenTage} Tage eingetragen)`);
  if (b.mitKoerper && b.woche.gewicht != null) {
    z.push(`Gewicht im 7-Tage-Schnitt: ${fmtKg(Math.round(b.woche.gewicht * 10) / 10)} kg${b.woche.gewichtVorher != null ? `, Woche davor ${fmtKg(Math.round(b.woche.gewichtVorher * 10) / 10)} kg` : ''}`);
  }
  if (b.beschwerden?.length) z.push(`Beschwerden: ${b.beschwerden.join('; ')}`);

  z.push('', 'Bester Satz je Übung, die letzten Trainings (älteste zuerst):');
  for (const [id, liste] of b.verlauf) {
    const u = nachId.get(id);
    if (u && liste.length) z.push(`- ${u.name}: ${liste.slice(-4).map((e) => satzText({ ...e.bester, seite: undefined }, u)).join(' → ')}`);
  }
  if (b.plan) {
    z.push('', `Mein Plan: ${b.plan.name}`);
    for (const t of b.plan.tage) {
      z.push(`${t.name} (${t.ort}): ${t.uebungen.map((p) => `${p.uebungId} ${zielText(p, nachId.get(p.uebungId))}`).join('; ')}`);
    }
    z.push(
      '',
      'Nur wenn eine Änderung am Plan wirklich sinnvoll ist: Gib am Ende den ganzen Plan in genau diesem JSON-Format aus, damit ich ihn in die App laden kann.',
      '{"name":"Planname","tage":[{"name":"Tag A","ort":"studio","uebungen":[{"id":"brustpresse-maschine","saetze":3,"wdhMin":6,"wdhMax":10}]}]}',
      '"ort" ist studio oder zuhause. Bei Halteübungen sind wdhMin und wdhMax Sekunden. Kein Bankdrücken. Erlaubte Kennungen:',
      b.uebungen.filter((u) => !/bankdruecken|schraegbank/.test(u.id)).map((u) => u.id).join(', '),
    );
  }
  return z.join('\n');
}

const ganz = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;

/** Liest einen Plan aus eingefügtem Text. Wirft einen verständlichen Fehler, wenn etwas nicht stimmt. */
export function planLesen(text: string, uebungen: Uebung[], id: string): Plan {
  const roh = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  let x: { name?: unknown; tage?: unknown };
  try {
    x = JSON.parse(roh);
  } catch {
    throw new Error('Darin steckt kein lesbarer Plan. Kopiere den ganzen Block von { bis }.');
  }
  if (!Array.isArray(x.tage) || !x.tage.length || x.tage.length > 7) throw new Error('Der Plan braucht 1 bis 7 Trainingstage.');
  const nachId = new Map(uebungen.map((u) => [u.id, u]));
  const tage = x.tage.map((t: Record<string, unknown> | null, i: number): PlanTag => {
    const name = typeof t?.name === 'string' && t.name.trim() ? t.name.trim().slice(0, 40) : `Tag ${i + 1}`;
    const ort: Ort = t?.ort === 'zuhause' ? 'zuhause' : 'studio';
    const liste = t?.uebungen;
    if (!Array.isArray(liste) || !liste.length || liste.length > 15) throw new Error(`${name}: 1 bis 15 Übungen sind möglich.`);
    const gesehen = new Set<string>();
    return {
      id: `${id}-${i + 1}`,
      name,
      ort,
      uebungen: liste.map((e: Record<string, unknown> | null): PlanUebung => {
        const u = nachId.get(String(e?.id));
        if (!u) throw new Error(`${name}: Die Übung „${String(e?.id)}“ gibt es in der App nicht.`);
        if (!u.orte.includes(ort)) throw new Error(`${name}: „${u.name}“ geht zu Hause nicht.`);
        if (gesehen.has(u.id)) throw new Error(`${name}: „${u.name}“ kommt doppelt vor.`);
        gesehen.add(u.id);
        const { saetze, wdhMin, wdhMax } = e as Record<string, unknown>;
        const grenze = u.art === 'zeit' ? 600 : 50;
        if (!ganz(saetze, 1, 8) || !ganz(wdhMin, 1, grenze) || !ganz(wdhMax, wdhMin, grenze)) {
          throw new Error(`${name}: Bei „${u.name}“ stimmen Sätze oder Wiederholungen nicht.`);
        }
        return { uebungId: u.id, saetze, wdhMin, wdhMax, pauseSek: 90 };
      }),
    };
  });
  const name = typeof x.name === 'string' && x.name.trim() ? x.name.trim().slice(0, 50) : 'Neuer Plan';
  return { id, name, beschreibung: 'Eingefügter Plan', tage };
}
