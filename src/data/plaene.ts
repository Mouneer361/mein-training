import type { Plan, PlanUebung } from '../domain/types';

function p(
  uebungId: string,
  saetze: number,
  wdhMin: number,
  wdhMax: number,
  pauseSek: number,
  notiz?: string,
): PlanUebung {
  const r: PlanUebung = { uebungId, saetze, wdhMin, wdhMax, pauseSek };
  if (notiz) r.notiz = notiz;
  return r;
}

export const PLAENE: Plan[] = [
  {
    id: 'gk3-brust',
    name: 'Ganzkörper 3× (Schwerpunkt Brust)',
    beschreibung:
      'Drei Ganzkörper-Tage pro Woche mit Schwerpunkt Brust (15 Sätze), Rücken 11, Beine zum Erhalt, dazu Schultern, Schulterblätter, Arme und Rumpf.',
    tage: [
      {
        id: 'gk3-brust-a',
        name: 'Tag A',
        ort: 'studio',
        uebungen: [
          p('brustpresse-maschine', 3, 6, 10, 150),
          p('latziehen-breit', 3, 8, 12, 120),
          p('beinpresse', 3, 8, 12, 120),
          p('kabel-fliegende', 2, 10, 15, 75),
          p('seitheben-kh', 3, 10, 15, 60),
          p('trizeps-druecken-kabel', 3, 10, 15, 60),
          p('stossen-kabel', 2, 10, 15, 45, 'Pro Seite'),
          p('pallof-press', 2, 10, 12, 60, 'Pro Seite'),
        ],
      },
      {
        id: 'gk3-brust-b',
        name: 'Tag B',
        ort: 'studio',
        uebungen: [
          p('brustpresse-schraeg-maschine', 3, 6, 10, 150),
          p('rudern-kabel-sitzend', 4, 8, 12, 120),
          p('rumaenisches-kreuzheben-lh', 3, 6, 10, 150),
          p('dips-vorgebeugt', 2, 8, 12, 90),
          p('bizepscurl-kh', 3, 10, 15, 60),
          p('face-pull', 2, 12, 15, 60),
          p('y-heben', 2, 10, 15, 60),
          p('seitstuetz', 2, 30, 45, 60, 'Pro Seite, Zeit in Sekunden'),
        ],
      },
      {
        id: 'gk3-brust-c',
        name: 'Tag C',
        ort: 'studio',
        uebungen: [
          p('brustpresse-maschine', 3, 6, 10, 120),
          p('rudern-kh-einarmig', 4, 8, 12, 120, 'Pro Seite'),
          p('bulgarian-split-squat', 2, 8, 12, 90, 'Pro Seite'),
          p('beinbeuger-liegend', 2, 10, 15, 90),
          p('butterfly-maschine', 2, 10, 15, 75),
          p('schulterdruecken-kh', 3, 8, 12, 90),
          p('hammercurl', 2, 10, 15, 60),
          p('farmers-walk-einseitig', 2, 30, 45, 60, 'Pro Seite, Zeit in Sekunden'),
        ],
      },
    ],
  },
  {
    id: 'zuhause',
    name: 'Zuhause',
    beschreibung: 'Training ohne Studio mit Klimmzugstange, Dipbarren, Kurzhanteln und Körpergewicht.',
    tage: [
      {
        id: 'zuhause-ganzkoerper',
        name: 'Zuhause Ganzkörper',
        ort: 'zuhause',
        uebungen: [
          p('klimmzug', 3, 5, 10, 120),
          p('dips', 3, 6, 12, 120),
          p('liegestuetz', 3, 8, 15, 90),
          p('rudern-kh-vorgebeugt', 3, 10, 12, 90),
          p('goblet-squat', 3, 10, 12, 90),
          p('seitheben-kh', 2, 12, 15, 60),
          p('bizepscurl-kh', 2, 10, 12, 60),
          p('plank', 2, 30, 45, 60, 'Zeit in Sekunden'),
        ],
      },
      {
        id: 'zuhause-brust-extra',
        name: 'Zuhause Brust-Extra',
        ort: 'zuhause',
        uebungen: [
          p('dips-vorgebeugt', 3, 6, 10, 90),
          p('liegestuetz-erhoeht', 3, 8, 15, 75),
          p('bodendruecken-kh', 3, 8, 12, 75),
          p('fliegende-boden', 2, 10, 15, 60),
        ],
      },
      {
        id: 'zuhause-haltung-fuesse',
        name: 'Haltung & Füße',
        ort: 'zuhause',
        uebungen: [
          p('seitstuetz', 2, 30, 45, 30, 'Pro Seite, Zeit in Sekunden'),
          p('bird-dog', 2, 8, 10, 30, 'Pro Seite'),
          p('dead-bug', 2, 8, 10, 30),
          p('liegestuetz-plus', 2, 8, 12, 30),
          p('wand-gleiten', 2, 8, 12, 30),
          p('kurzer-fuss', 2, 10, 12, 20, 'Pro Seite'),
          p('wadenheben-einbeinig', 2, 12, 15, 30, 'Pro Seite'),
          p('einbeinstand', 2, 30, 45, 20, 'Pro Seite, Zeit in Sekunden'),
        ],
      },
    ],
  },
  {
    id: 'ok-uk4',
    name: 'Oberkörper/Unterkörper 4×',
    beschreibung: 'Vier Tage pro Woche: zweimal Oberkörper, zweimal Unterkörper.',
    tage: [
      {
        id: 'ok-uk4-ok-a',
        name: 'Oberkörper A',
        ort: 'studio',
        uebungen: [
          p('brustpresse-maschine', 4, 6, 10, 150),
          p('rudern-lh-vorgebeugt', 4, 6, 10, 150),
          p('schulterdruecken-kh', 3, 8, 12, 90),
          p('latziehen-untergriff-eng', 3, 8, 12, 90),
          p('curl-sz', 2, 10, 12, 60),
          p('trizeps-druecken-kabel', 3, 10, 15, 60),
        ],
      },
      {
        id: 'ok-uk4-uk-a',
        name: 'Unterkörper A',
        ort: 'studio',
        uebungen: [
          p('kniebeuge-lh', 4, 6, 10, 150),
          p('rumaenisches-kreuzheben-lh', 3, 8, 10, 120),
          p('beinstrecker', 3, 10, 15, 75),
          p('wadenheben-stehend', 3, 10, 15, 60),
          p('beinheben-haengend', 3, 8, 12, 60),
        ],
      },
      {
        id: 'ok-uk4-ok-b',
        name: 'Oberkörper B',
        ort: 'studio',
        uebungen: [
          p('brustpresse-schraeg-maschine', 4, 6, 10, 150),
          p('latziehen-breit', 4, 8, 12, 120),
          p('seitheben-kh', 3, 10, 15, 60),
          p('rudern-kabel-sitzend', 3, 8, 12, 90),
          p('curl-kabel', 3, 10, 12, 60),
          p('ueberkopf-trizeps-kabel', 3, 10, 15, 60),
        ],
      },
      {
        id: 'ok-uk4-uk-b',
        name: 'Unterkörper B',
        ort: 'studio',
        uebungen: [
          p('beinpresse', 4, 8, 12, 150),
          p('hip-thrust-lh', 3, 8, 12, 120),
          p('beinbeuger-liegend', 3, 10, 12, 90),
          p('wadenheben-sitzend', 3, 10, 15, 60),
          p('plank', 3, 30, 60, 60, 'Zeit in Sekunden'),
        ],
      },
    ],
  },
  {
    id: 'ppl',
    name: 'Push/Pull/Beine',
    beschreibung: 'Klassische Drei-Tage-Aufteilung: Drücken, Ziehen, Beine.',
    tage: [
      {
        id: 'ppl-push',
        name: 'Push',
        ort: 'studio',
        uebungen: [
          p('brustpresse-maschine', 4, 6, 10, 150),
          p('brustpresse-schraeg-maschine', 3, 8, 12, 120),
          p('schulterdruecken-kh', 3, 8, 12, 90),
          p('seitheben-kh', 3, 10, 15, 60),
          p('trizeps-druecken-kabel', 3, 10, 15, 60),
          p('ueberkopf-trizeps-kabel', 2, 10, 15, 60),
        ],
      },
      {
        id: 'ppl-pull',
        name: 'Pull',
        ort: 'studio',
        uebungen: [
          p('latziehen-breit', 4, 8, 12, 120),
          p('rudern-lh-vorgebeugt', 3, 6, 10, 150),
          p('rudern-kabel-sitzend', 3, 8, 12, 90),
          p('face-pull', 3, 12, 15, 60),
          p('bizepscurl-kh', 3, 10, 12, 60),
          p('hammercurl', 2, 10, 15, 60),
        ],
      },
      {
        id: 'ppl-beine',
        name: 'Beine',
        ort: 'studio',
        uebungen: [
          p('kniebeuge-lh', 4, 6, 10, 150),
          p('rumaenisches-kreuzheben-lh', 3, 8, 10, 120),
          p('beinpresse', 3, 10, 12, 120),
          p('beinbeuger-sitzend', 3, 10, 15, 75),
          p('wadenheben-stehend', 3, 10, 15, 60),
          p('beinheben-haengend', 3, 8, 12, 60),
        ],
      },
    ],
  },
];
