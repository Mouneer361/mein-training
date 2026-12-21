import type { PausenSignal } from '../domain/types';

/** Beides, weil Android die Vibration von Web-Apps verwirft, wenn das Touch-Feedback aus ist. */
export const STANDARD_SIGNAL: PausenSignal = 'beides';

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

// Nach einem Neuladen mitten in der Pause reicht so ein beliebiger Tipp, damit der Ton wieder geht.
if (typeof window !== 'undefined') window.addEventListener('pointerup', tonVorbereiten);

function ton(): void {
  if (!audio) return;
  if (audio.state !== 'running') void audio.resume();
  for (const [i, hz] of [660, 880, 660, 880].entries()) {
    const start = audio.currentTime + 0.05 + i * 0.25;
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

export function signalGeben(art: PausenSignal = STANDARD_SIGNAL): void {
  if (art === 'vibration' || art === 'beides') navigator.vibrate?.([300, 120, 300]);
  if (art === 'ton' || art === 'beides') ton();
}
