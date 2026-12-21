// Regeln rund um ein Training – ohne Datenbank und Oberfläche, damit alles testbar ist.
import { fmtKg, naechsterVorschlag } from './progression';
import type { Einstellungen, Ort, Plan, PlanTag, PlanUebung, Satz, Seite, Training, TrainingUebung, Uebung } from './types';

/** So viele Trainings zählen als leichter Wiedereinstieg (2 Wochen à 3). */
export const EINSTIEG_TRAININGS = 6;
/** Ohne neuen Satz in dieser Zeit gilt das Training als mit dem letzten Satz beendet. */
const VERGESSEN_MS = 60 * 60 * 1000;

/** Verstellbare Kurzhanteln zu Hause: 2,5er-Stufen bis 24 kg je Hantel. */
export const HANTEL_ZUHAUSE = { schrittKg: 2.5, maxKg: 24 };

/** Dieselbe Übung kann zu Hause andere Gewichtsstufen haben als im Studio. */
export function uebungAmOrt(u: Uebung, ort: Ort): Uebung {
  return ort === 'zuhause' && u.geraet === 'kurzhantel' && u.schrittKg > 0 ? { ...u, ...HANTEL_ZUHAUSE, stufen: undefined } : u;
}

/** Montag 0 Uhr der Woche (Ortszeit). */
export function wochenStart(jetzt: Date): Date {
  return new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() - ((jetzt.getDay() + 6) % 7));
}

type SatzWerte = Pick<Satz, 'gewichtKg' | 'wdh' | 'aufwaermen' | 'seite'>;

/** Übungen eines Plan-Tags fürs Training; im Einstieg ein Satz weniger (mindestens 2). */
export function tagUebungen(tag: PlanTag, einstieg: boolean): TrainingUebung[] {
  return tag.uebungen.map((pu) =>
    einstieg ? { ...pu, saetze: Math.min(pu.saetze, Math.max(2, pu.saetze - 1)), zielRir: 3 } : { ...pu },
  );
}

/** Der Tag nach dem zuletzt gemachten, am Ende wieder von vorn. */
export function naechsterTag(plan: Plan, letzterTagId?: string): PlanTag | undefined {
  const i = plan.tage.findIndex((t) => t.id === letzterTagId);
  return plan.tage[(i + 1) % plan.tage.length];
}

/** Der zuletzt ausgelassene Tag zählt wie gemacht, solange danach kein Training des Plans kam. */
export function letzterTagId(plan: Plan, letztes?: Pick<Training, 'start' | 'planTagId'>, ausgelassen?: Einstellungen['ausgelassen']): string | undefined {
  if (ausgelassen?.planId === plan.id && ausgelassen.zeit > (letztes?.start ?? '')) return ausgelassen.tagId;
  return letztes?.planTagId;
}

export function noetigeSaetze(tu: Pick<PlanUebung, 'saetze'>, u?: Pick<Uebung, 'einseitig'>): number {
  return tu.saetze * (u?.einseitig ? 2 : 1);
}

export function istErledigt(tu: TrainingUebung, u: Uebung | undefined, heute: SatzWerte[]): boolean {
  return !!tu.uebersprungen || heute.filter((s) => !s.aufwaermen).length >= noetigeSaetze(tu, u);
}

export interface Vorbelegung {
  /** undefined = noch unbekannt, der Nutzer muss es eintragen. */
  gewichtKg: number | undefined;
  wdh: number;
  seite?: Seite;
}

/** Welche Werte für den nächsten Satz schon im Formular stehen. */
export function naechsterSatz(
  u: Uebung,
  tu: TrainingUebung,
  letzteEinheit: SatzWerte[],
  heute: SatzWerte[],
): Vorbelegung {
  const arbeit = heute.filter((s) => !s.aufwaermen);
  let seite: Seite | undefined;
  if (u.einseitig) {
    const links = arbeit.filter((s) => s.seite === 'links').length;
    const rechts = arbeit.filter((s) => s.seite === 'rechts').length;
    seite = links <= rechts ? 'links' : 'rechts';
  }
  const aufSeite = (s: SatzWerte) => !seite || s.seite === seite;
  const hier = arbeit.filter(aufSeite);
  const zuletztHeute = hier.at(-1) ?? arbeit.at(-1);
  const v = naechsterVorschlag(u, tu, letzteEinheit);

  const gewichtKg =
    zuletztHeute?.gewichtKg ?? tu.startKg ?? (v.grund === 'erstesMal' ? (u.art === 'gewicht' ? undefined : 0) : v.gewichtKg);

  let wdh = hier.at(-1)?.wdh ?? tu.wdhMin;
  if (v.grund === 'halten') wdh = tu.wdhMax;
  if (tu.startKg != null) wdh = hier.at(-1)?.wdh ?? tu.wdhMax;
  else if (v.grund === 'wdhSteigern') {
    const damals = letzteEinheit.filter((s) => !s.aufwaermen && aufSeite(s) && s.gewichtKg === gewichtKg);
    const vergleich = damals[hier.length] ?? damals.at(-1);
    if (vergleich) wdh = Math.min(Math.max(tu.wdhMax, vergleich.wdh), vergleich.wdh + (u.art === 'zeit' ? 5 : 1));
  }
  return seite ? { gewichtKg, wdh, seite } : { gewichtKg, wdh };
}

/** Wie viele Sätze komplett eingetragen sind; bei einseitigen Übungen gehören links und rechts zusammen. */
export function satzRunde(u: Pick<Uebung, 'einseitig'>, heute: SatzWerte[]): number {
  if (!u.einseitig) return heute.length;
  const zahl = (seite: Seite) => heute.filter((s) => !s.aufwaermen && s.seite === seite).length;
  return Math.min(zahl('links'), zahl('rechts')) + heute.filter((s) => s.aufwaermen).length;
}

/** Ende des Trainings. Wer das Beenden vergisst, bekommt kein 14-Stunden-Training. */
export function endeZeitpunkt(jetzt: Date, letzterSatz?: string): string {
  if (letzterSatz && jetzt.getTime() - new Date(letzterSatz).getTime() > VERGESSEN_MS) return letzterSatz;
  return jetzt.toISOString();
}

export function dauerMinuten(t: Pick<Training, 'start' | 'ende'>, jetzt = new Date()): number {
  const ende = t.ende ? new Date(t.ende) : jetzt;
  return Math.max(0, Math.round((ende.getTime() - new Date(t.start).getTime()) / 60000));
}

/** Ersetzt die Übung in einem Plan-Eintrag; der Zielbereich passt sich an, wenn Zeit und Wiederholungen wechseln. */
export function eintragFuer<T extends PlanUebung>(alt: T, altU: Uebung | undefined, neu: Uebung): T {
  const e: T = { ...alt, uebungId: neu.id };
  delete e.notiz;
  if ((altU?.art === 'zeit') !== (neu.art === 'zeit')) {
    e.wdhMin = neu.art === 'zeit' ? 30 : 8;
    e.wdhMax = neu.art === 'zeit' ? 45 : 12;
  }
  return e;
}

export function satzText(s: SatzWerte, u?: Pick<Uebung, 'art'>): string {
  let t: string;
  if (u?.art === 'zeit') t = s.gewichtKg > 0 ? `${fmtKg(s.gewichtKg)} kg · ${s.wdh} Sek.` : `${s.wdh} Sek.`;
  else if (u?.art === 'koerpergewicht') t = s.gewichtKg > 0 ? `+${fmtKg(s.gewichtKg)} kg × ${s.wdh}` : `${s.wdh} Wdh.`;
  else t = `${fmtKg(s.gewichtKg)} kg × ${s.wdh}`;
  return s.seite ? `${s.seite === 'links' ? 'L' : 'R'} ${t}` : t;
}

/** Liest eine Eingabe wie "62,5". undefined = keine gültige Zahl. */
export function zahlLesen(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return undefined;
  return Math.round(Number(t) * 100) / 100;
}
