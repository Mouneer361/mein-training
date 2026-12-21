import type { PausenSignal } from '../domain/types';

let audio: AudioContext | undefined;

/** Browser erlauben Ton erst nach einem Tipp – deshalb beim Speichern eines Satzes aufrufen. */
export function tonVorbereiten(): void {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // Ohne Ton geht es auch.
  }
}

function ton(): void {
  if (!audio) return;
  for (const [i, hz] of [660, 880].entries()) {
    const start = audio.currentTime + i * 0.25;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.3, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
    o.connect(g).connect(audio.destination);
    o.start(start);
    o.stop(start + 0.23);
  }
}

export function signalGeben(art: PausenSignal = 'vibration'): void {
  if (art === 'vibration' || art === 'beides') navigator.vibrate?.([300, 120, 300]);
  if (art === 'ton' || art === 'beides') ton();
}
