import type { Geraet, Muskel } from '../domain/types';

export const MUSKEL_NAMEN: Record<Muskel, string> = {
  brust: 'Brust',
  ruecken: 'Rücken',
  schultern: 'Schultern',
  schulterblatt: 'Schulterblatt',
  bizeps: 'Bizeps',
  trizeps: 'Trizeps',
  quadrizeps: 'Oberschenkel vorn',
  beinbeuger: 'Oberschenkel hinten',
  gesaess: 'Gesäß',
  waden: 'Waden',
  rumpf: 'Rumpf',
  unterarme: 'Unterarme',
  fuesse: 'Füße',
};

export const GERAETE_NAMEN: Record<Geraet, string> = {
  langhantel: 'Langhantel',
  kurzhantel: 'Kurzhantel',
  maschine: 'Maschine',
  kabelzug: 'Kabelzug',
  koerpergewicht: 'Körpergewicht',
  klimmzugstange: 'Klimmzugstange',
  dipbarren: 'Dipbarren',
  sonstiges: 'Sonstiges',
};
