import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { NeuerSatz } from '../db/training';
import { leichter, schwerer } from '../domain/progression';
import { uhrzeit } from '../domain/pausen';
import { zahlLesen } from '../domain/training';
import type { Seite, Uebung } from '../domain/types';
import { signalGeben } from '../geraet/signal';

const alsText = (n: number | undefined) => (n == null ? '' : String(n).replace('.', ','));

interface ZahlProps {
  name: string;
  wert: string;
  setzen: (wert: string) => void;
  weniger: (n: number) => number;
  mehr: (n: number) => number;
}

function Zahl({ name, wert, setzen, weniger, mehr }: ZahlProps) {
  const zahl = zahlLesen(wert) ?? 0;
  return (
    <div className="zahl">
      <span>{name}</span>
      <div>
        <button type="button" aria-label={`${name} weniger`} onClick={() => setzen(alsText(weniger(zahl)))}>−</button>
        <input
          aria-label={name}
          inputMode="decimal"
          autoComplete="off"
          placeholder="?"
          value={wert}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setzen(e.target.value)}
        />
        <button type="button" aria-label={`${name} mehr`} onClick={() => setzen(alsText(mehr(zahl)))}>+</button>
      </div>
    </div>
  );
}

/** Zählt die Sekunden mit und trägt sie beim Stoppen ein. Vibriert, wenn das Ziel erreicht ist. */
function Stoppuhr({ ziel, onStopp }: { ziel: number; onStopp: (sek: number) => void }) {
  const signal = useLiveQuery(async () => (await db.einstellungen.get('ich'))?.pausenSignal, []);
  const [start, setStart] = useState<number>();
  const [sek, setSek] = useState(0);
  const gemeldet = useRef(false);
  useEffect(() => {
    if (start == null) return;
    const uhr = setInterval(() => {
      const s = Math.floor((Date.now() - start) / 1000);
      setSek(s);
      if (s >= ziel && !gemeldet.current) {
        gemeldet.current = true;
        signalGeben(signal);
      }
    }, 200);
    return () => clearInterval(uhr);
  }, [start, ziel, signal]);
  return (
    <button
      type="button"
      className={`knopf ${start == null ? 'zweit' : ''}`}
      onClick={() => {
        if (start == null) {
          gemeldet.current = false;
          setSek(0);
          setStart(Date.now());
        } else {
          setStart(undefined);
          onStopp(Math.max(1, Math.floor((Date.now() - start) / 1000)));
        }
      }}
    >
      {start == null ? 'Stoppuhr starten' : `Stopp (${sek} Sek.)`}
    </button>
  );
}

const RIR = [0, 1, 2, 3, 4];

interface Props {
  uebung: Uebung;
  start: { gewichtKg: number | undefined; wdh: number; seite?: Seite; rir?: number; aufwaermen?: boolean };
  knopf: string;
  onSpeichern: (satz: NeuerSatz) => void;
  /** Im laufenden Training: erst die Pause starten, dann den Satz eintragen. */
  pause?: { sek: number; gestartet: boolean; onStart: (sek: number) => void };
}

/** Formular für einen Satz. Bei neuen Werten mit neuem `key` einbinden, damit es frisch startet. */
export function SatzEingabe({ uebung, start, knopf, onSpeichern, pause }: Props) {
  const [gewicht, setGewicht] = useState(alsText(start.gewichtKg));
  const [wdh, setWdh] = useState(alsText(start.wdh));
  const [seite, setSeite] = useState(start.seite);
  const [rir, setRir] = useState(start.rir);
  const [aufwaermen, setAufwaermen] = useState(start.aufwaermen ?? false);

  const mitGewicht = uebung.schrittKg > 0 || (start.gewichtKg ?? 0) > 0;
  const stufen = uebung.schrittKg > 0 ? uebung : { schrittKg: 2.5 };
  const wdhSchritt = uebung.art === 'zeit' ? 5 : 1;
  const g = mitGewicht ? zahlLesen(gewicht) : 0;
  const w = zahlLesen(wdh);
  const gueltig = g != null && g <= 1000 && w != null && Number.isInteger(w) && w >= 1 && w <= 3600;

  const pauseSek = pause && (aufwaermen ? Math.min(60, pause.sek) : pause.sek);

  return (
    <div>
      {pause && pauseSek != null && (
        <div className="knoepfe">
          <button type="button" className={`knopf${pause.gestartet ? ' zweit klein' : ''}`} onClick={() => pause.onStart(pauseSek)}>
            {pause.gestartet ? 'Pause neu starten' : `${uebung.einseitig ? 'Beide Seiten' : 'Satz'} fertig → Pause`} {uhrzeit(pauseSek)}
          </button>
          {pause.gestartet && <strong>Jetzt eintragen, was du geschafft hast:</strong>}
        </div>
      )}
      {uebung.einseitig && (
        <div className="chips" role="group" aria-label="Seite">
          {(['links', 'rechts'] as const).map((s) => (
            <button key={s} type="button" className={`chip${seite === s ? ' aktiv' : ''}`} aria-pressed={seite === s} onClick={() => setSeite(s)}>
              {s === 'links' ? 'Links' : 'Rechts'}
            </button>
          ))}
        </div>
      )}
      <div className={`zahlen${mitGewicht ? '' : ' eine'}`}>
        {mitGewicht && (
          <Zahl
            name={uebung.art === 'gewicht' ? (uebung.geraet === 'kurzhantel' ? 'kg je Hantel' : 'Gewicht (kg)') : 'Zusatz (kg)'}
            wert={gewicht}
            setzen={setGewicht}
            weniger={(n) => leichter(n, stufen)}
            mehr={(n) => schwerer(n, stufen)}
          />
        )}
        <Zahl
          name={uebung.art === 'zeit' ? 'Sekunden' : 'Wiederholungen'}
          wert={wdh}
          setzen={setWdh}
          weniger={(n) => Math.max(1, n - wdhSchritt)}
          mehr={(n) => n + wdhSchritt}
        />
      </div>
      <div className="knoepfe">
        {uebung.art === 'zeit' && <Stoppuhr ziel={start.wdh} onStopp={(s) => setWdh(String(s))} />}
        <button
          type="button"
          className={`knopf${pause && !pause.gestartet ? ' zweit' : ''}`}
          disabled={!gueltig}
          onClick={() =>
            gueltig &&
            onSpeichern({
              gewichtKg: g,
              wdh: w,
              aufwaermen,
              ...(uebung.einseitig && seite ? { seite } : {}),
              ...(rir != null ? { rir } : {}),
            })
          }
        >
          {knopf}
        </button>
      </div>
      {!gueltig && <p className="leise">{g == null ? 'Bitte zuerst das Gewicht eintragen.' : 'Bitte ganze Zahlen ab 1 eintragen.'}</p>}
      <p className="leise">Wie viele wären noch gegangen? (freiwillig)</p>
      <div className="chips" role="group" aria-label="Wiederholungen übrig">
        {RIR.map((r) => (
          <button key={r} type="button" className={`chip${rir === r ? ' aktiv' : ''}`} aria-pressed={rir === r} onClick={() => setRir(rir === r ? undefined : r)}>
            {r === 4 ? '4+' : r}
          </button>
        ))}
      </div>
      <label className="haken">
        <input type="checkbox" checked={aufwaermen} onChange={(e) => setAufwaermen(e.target.checked)} />
        Aufwärmsatz (zählt nicht mit)
      </label>
    </div>
  );
}
