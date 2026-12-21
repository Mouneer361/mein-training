// Zentrales Datenmodell der App. Alles, was gespeichert wird, ist hier beschrieben.

export type Muskel =
  | 'brust'
  | 'ruecken'
  | 'schultern'
  | 'schulterblatt'
  | 'bizeps'
  | 'trizeps'
  | 'quadrizeps'
  | 'beinbeuger'
  | 'gesaess'
  | 'waden'
  | 'rumpf'
  | 'unterarme'
  | 'fuesse';

export type Geraet =
  | 'langhantel'
  | 'kurzhantel'
  | 'maschine'
  | 'kabelzug'
  | 'koerpergewicht'
  | 'klimmzugstange'
  | 'dipbarren'
  | 'sonstiges';

export type Ort = 'studio' | 'zuhause';

/** Art der Übung: bestimmt, was pro Satz eingetragen wird. */
export type UebungsArt = 'gewicht' | 'koerpergewicht' | 'zeit';

export interface Uebung {
  /** Feste, sprechende Kennung, z. B. "bankdruecken-lh". Ändert sich nie. */
  id: string;
  name: string;
  hauptmuskel: Muskel;
  nebenmuskeln: Muskel[];
  geraet: Geraet;
  /** Wo die Übung möglich ist. */
  orte: Ort[];
  art: UebungsArt;
  /** true = jede Seite einzeln (links/rechts getrennt erfassen). */
  einseitig: boolean;
  /** Kleinster sinnvoller Gewichtssprung in kg (0 bei reinem Körpergewicht/Zeit). */
  schrittKg: number;
  /** Schwerstes vorhandenes Gewicht. Wird nur für die Hanteln zu Hause gesetzt (siehe uebungAmOrt). */
  maxKg?: number;
  /** Echte Gewichte am eigenen Gerät (aufsteigend). Geht vor `schrittKg`. */
  stufen?: number[];
  /** Kurzer Ausführungshinweis, 1–2 Sätze. */
  hinweis?: string;
  /** Link zu einem kurzen Video. */
  video?: string;
  /** Eigene Notiz zum Gerät, z. B. "Sitz 4, Lehne 2". */
  notiz?: string;
  /** Vom Nutzer selbst angelegt. */
  eigene?: boolean;
}

export interface PlanUebung {
  uebungId: string;
  saetze: number;
  /** Wiederholungsbereich, bei art "zeit" in Sekunden. */
  wdhMin: number;
  wdhMax: number;
  pauseSek: number;
  /** Ziel-RIR (Wiederholungen "in Reserve"), optional. */
  zielRir?: number;
  notiz?: string;
}

export interface PlanTag {
  id: string;
  name: string;
  ort: Ort;
  uebungen: PlanUebung[];
}

export interface Plan {
  id: string;
  name: string;
  beschreibung?: string;
  tage: PlanTag[];
}

/** Übung innerhalb eines Trainings: Kopie aus dem Plan, darf im Training geändert werden. */
export interface TrainingUebung extends PlanUebung {
  uebersprungen?: boolean;
  /** Heute bewusst mit diesem Gewicht anfangen (leichter neu anlaufen). */
  startKg?: number;
}

export interface Pause {
  /** Ende der Pause (Millisekunden seit 1970). */
  bis: number;
  dauerSek: number;
}

/** Ein Training ohne `ende` läuft gerade. Davon gibt es höchstens eins. */
export interface Training {
  id?: number;
  /** Name des Trainingstags zum Zeitpunkt des Starts, z. B. "Tag A". */
  name?: string;
  uebungen?: TrainingUebung[];
  pause?: Pause;
  /** Satz gemacht und Pause gestartet, aber noch nicht eingetragen (siehe satzRunde). */
  satzFertig?: { uebungId: string; runde: number };
  /** ISO-Datum mit Uhrzeit des Starts. */
  start: string;
  ende?: string;
  planId?: string;
  planTagId?: string;
  ort: Ort;
  notiz?: string;
  /** Freitext "Beschwerden heute" (z. B. Rücken, Fuß). */
  beschwerden?: string;
}

export type Seite = 'links' | 'rechts';

export interface Satz {
  id?: number;
  trainingId: number;
  uebungId: string;
  /** Reihenfolge innerhalb der Übung, ab 1. */
  nr: number;
  /** Zusatz- bzw. Hantelgewicht in kg (0 bei reinem Körpergewicht). */
  gewichtKg: number;
  /** Wiederholungen, bei art "zeit" Sekunden. */
  wdh: number;
  rir?: number;
  aufwaermen: boolean;
  seite?: Seite;
  zeit: string;
}

export interface KoerperEintrag {
  id?: number;
  /** ISO-Datum (YYYY-MM-DD). */
  datum: string;
  gewichtKg?: number;
  bauchCm?: number;
  brustCm?: number;
  armCm?: number;
  notiz?: string;
}

/** Laufpad oder Spaziergang, von Hand eingetragen. */
export interface LaufEintrag {
  id?: number;
  datum: string;
  minuten?: number;
  schritte?: number;
}

/** Fortschrittsfoto. Bleibt nur auf dem Gerät und ist nicht in der Sicherung. */
export interface Foto {
  id?: number;
  datum: string;
  bild: Blob;
}

export interface EssenEintrag {
  id?: number;
  datum: string;
  name: string;
  kcal: number;
  eiweissG: number;
  kohlenhydrateG?: number;
  fettG?: number;
}

export interface EssenVorlage {
  id?: number;
  /** Mit Menge, z. B. "Magerquark 250 g". Die Werte gelten für diese Portion. */
  name: string;
  barcode?: string;
  kcal: number;
  eiweissG: number;
  kohlenhydrateG?: number;
  fettG?: number;
}

export type Ziel = 'abnehmen' | 'halten' | 'aufbauen';

export type PausenSignal = 'vibration' | 'ton' | 'beides' | 'aus';

export interface Einstellungen {
  id: 'ich';
  groesseCm?: number;
  geburtsjahr?: number;
  ziel: Ziel;
  kcalZiel?: number;
  eiweissZielG?: number;
  aktiverPlanId?: string;
  standardPauseSek: number;
  /** Zeichen am Ende der Pause (Standard: Vibration). */
  pausenSignal?: PausenSignal;
  /** true = leichter Wiedereinstieg abgeschaltet. */
  einstiegAus?: boolean;
  /** true = keine Vorschläge für Aufwärmsätze. */
  aufwaermAus?: boolean;
  /** true = Kalorienziel anzeigen. Ohne das zählt nur Eiweiß. */
  kcalAn?: boolean;
  /** Dieser Plan-Tag wurde ausgelassen, der nächste rückt nach. */
  ausgelassen?: { planId: string; tagId: string; zeit: string };
  /** ISO-Zeitpunkt der letzten Sicherung. */
  letzteSicherung?: string;
}
