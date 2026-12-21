import { useEffect, useRef, useState } from 'react';
import { db } from '../db/db';
import type { PausenSignal, Training } from '../domain/types';
import { signalGeben } from '../geraet/signal';

/** Leiste über dem Menü. Das Pausenende steht in der Datenbank und übersteht so ein Neuladen. */
export function PausenTimer({ training, signal }: { training: Training; signal?: PausenSignal }) {
  const pause = training.pause;
  const [jetzt, setJetzt] = useState(Date.now());
  const gemeldet = useRef(0);

  useEffect(() => {
    if (!pause) return;
    const tick = () => {
      const t = Date.now();
      setJetzt(t);
      if (t >= pause.bis && gemeldet.current !== pause.bis) {
        gemeldet.current = pause.bis;
        // Nur rechtzeitig melden, nicht erst Minuten später beim Zurückkommen.
        if (t - pause.bis < 3000) signalGeben(signal);
      }
    };
    tick();
    const uhr = setInterval(tick, 250);
    return () => clearInterval(uhr);
  }, [pause?.bis, signal]);

  if (!pause) return null;
  const rest = Math.ceil((pause.bis - jetzt) / 1000);
  if (rest < -60) return null;
  const setzen = (p: Training['pause']) => void db.trainings.update(training.id!, { pause: p });
  const verschieben = (sek: number) => setzen({ ...pause, bis: Math.max(Date.now(), pause.bis + sek * 1000) });

  if (rest <= 0) {
    return (
      <div className="pause vorbei" role="status">
        <strong>Weiter geht’s!</strong>
        <button type="button" onClick={() => setzen(undefined)}>OK</button>
      </div>
    );
  }
  return (
    <div className="pause">
      <strong role="timer">{Math.floor(rest / 60)}:{String(rest % 60).padStart(2, '0')}</strong>
      <button type="button" aria-label="15 Sekunden weniger" onClick={() => verschieben(-15)}>−15</button>
      <button type="button" aria-label="15 Sekunden mehr" onClick={() => verschieben(15)}>+15</button>
      <button type="button" onClick={() => setzen(undefined)}>Überspringen</button>
    </div>
  );
}
