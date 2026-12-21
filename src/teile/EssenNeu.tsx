import { useEffect, useMemo, useState } from 'react';
import { lebensmittelSuchen, portion, type Lebensmittel } from '../domain/essen';
import { fmtKg } from '../domain/progression';
import { zahlLesen } from '../domain/training';
import type { EssenVorlage } from '../domain/types';
import { useZurueckTaste } from '../geraet/hooks';
import { lebensmittelLaden, produktHolen } from '../geraet/lebensmittel';
import { Barcode } from './Barcode';

interface Props {
  onZu: () => void;
  onFertig: (werte: Omit<EssenVorlage, 'id'>, favorit: boolean) => void;
}

const LEER: Lebensmittel = { name: '', kcal: 0, eiweissG: 0 };

export function EssenNeu({ onZu, onFertig }: Props) {
  const [ansicht, setAnsicht] = useState<'suche' | 'scan'>('suche');
  const [suche, setSuche] = useState('');
  const [liste, setListe] = useState<Lebensmittel[]>();
  const [fehler, setFehler] = useState('');
  const [laedt, setLaedt] = useState(false);
  const [gewaehlt, setGewaehlt] = useState<{ l: Lebensmittel; art: 'liste' | 'scan' | 'selbst' }>();
  useZurueckTaste(onZu);
  useEffect(() => {
    lebensmittelLaden().then(setListe, () => setFehler('Die Lebensmittel-Liste konnte nicht geladen werden.'));
  }, []);
  const treffer = useMemo(() => lebensmittelSuchen(liste ?? [], suche), [liste, suche]);

  async function gescannt(code: string) {
    setAnsicht('suche');
    setFehler('');
    setLaedt(true);
    try {
      setGewaehlt({ l: await produktHolen(code), art: 'scan' });
    } catch (e) {
      setFehler(e instanceof Error ? e.message : 'Das hat nicht geklappt.');
    } finally {
      setLaedt(false);
    }
  }

  const zurueck = gewaehlt ? () => setGewaehlt(undefined) : ansicht === 'scan' ? () => setAnsicht('suche') : onZu;
  return (
    <div className="ueberlagerung" role="dialog" aria-modal="true" aria-label="Essen eintragen">
      <div className="kopf">
        <h1>Essen eintragen</h1>
        <button type="button" className="knopf zweit klein" onClick={zurueck}>Zurück</button>
      </div>
      {gewaehlt ? (
        <Menge {...gewaehlt} onFertig={onFertig} />
      ) : ansicht === 'scan' ? (
        <Barcode onCode={(c) => void gescannt(c)} />
      ) : (
        <>
          <label className="feld">Lebensmittel suchen<input type="search" autoComplete="off" placeholder="z. B. Reis gekocht" value={suche} onChange={(e) => setSuche(e.target.value)} /></label>
          <div className="reihe">
            <button type="button" className="knopf zweit klein" onClick={() => setAnsicht('scan')}>Barcode scannen</button>
            <button type="button" className="knopf zweit klein" onClick={() => setGewaehlt({ l: { ...LEER, name: suche }, art: 'selbst' })}>Selbst eingeben</button>
          </div>
          {laedt && <p className="leise" role="status">Suche das Produkt …</p>}
          {fehler && <p className="warnung" role="alert">{fehler}</p>}
          <ul className="saetze">
            {treffer.map((l, i) => (
              <li key={i}>
                <button type="button" className="aufklapp" onClick={() => setGewaehlt({ l, art: 'liste' })}>
                  <span>{l.name}</span>
                  <span className="leise ziel">{fmtKg(l.eiweissG)} g Eiweiß<br />{l.kcal} kcal / 100 g</span>
                </button>
              </li>
            ))}
          </ul>
          {suche.trim() && liste && !treffer.length && <p className="leise">Nichts gefunden. Versuch ein kürzeres Wort oder „Selbst eingeben“.</p>}
        </>
      )}
    </div>
  );
}

const text = (n: number | undefined) => (n == null ? '' : String(n).replace('.', ','));

function Menge({ l, art, onFertig }: { l: Lebensmittel; art: 'liste' | 'scan' | 'selbst'; onFertig: Props['onFertig'] }) {
  const selbst = art === 'selbst';
  const [name, setName] = useState(l.name);
  const [kcal, setKcal] = useState(selbst ? '' : text(l.kcal));
  const [eiweiss, setEiweiss] = useState(selbst ? '' : text(l.eiweissG));
  const [gramm, setGramm] = useState(selbst ? '' : '100');
  const [favorit, setFavorit] = useState(false);
  const g = zahlLesen(gramm), k = zahlLesen(kcal), e = zahlLesen(eiweiss);
  const ok = name.trim().length > 1 && k != null && e != null && k <= (selbst ? 5000 : 950) && e <= (selbst ? 400 : 100) && (selbst || (g != null && g > 0 && g <= 3000));
  const werte = !ok ? undefined
    : selbst ? { name: name.trim(), kcal: Math.round(k), eiweissG: e }
    : portion({ ...l, name: name.trim(), kcal: k, eiweissG: e }, g!);
  return (
    <>
      {art === 'scan' && <p className="warnung">Bitte kurz mit der Packung vergleichen. Die Werte tragen Freiwillige ein (Quelle: Open Food Facts).</p>}
      <label className="feld">Name<input value={name} maxLength={80} onChange={(x) => setName(x.target.value)} /></label>
      <div className="zahlen">
        <label className="feld">{selbst ? 'Eiweiß (g)' : 'Eiweiß je 100 g'}<input inputMode="decimal" autoComplete="off" value={eiweiss} onChange={(x) => setEiweiss(x.target.value)} /></label>
        <label className="feld">{selbst ? 'Kalorien' : 'Kalorien je 100 g'}<input inputMode="decimal" autoComplete="off" value={kcal} onChange={(x) => setKcal(x.target.value)} /></label>
      </div>
      {selbst ? <p className="leise">Werte für die ganze Portion.</p> : (
        <>
          <label className="feld">Menge in Gramm<input inputMode="decimal" autoComplete="off" value={gramm} onFocus={(x) => x.target.select()} onChange={(x) => setGramm(x.target.value)} /></label>
          <div className="chips">{[50, 100, 150, 200, 250].map((n) => <button key={n} type="button" className={`chip${g === n ? ' aktiv' : ''}`} onClick={() => setGramm(String(n))}>{n}</button>)}</div>
        </>
      )}
      {werte && <p className="vorschlag">{fmtKg(werte.eiweissG)} g Eiweiß · {werte.kcal} kcal</p>}
      <label className="haken"><input type="checkbox" checked={favorit} onChange={(x) => setFavorit(x.target.checked)} />Als Favorit merken</label>
      <div className="knoepfe"><button type="button" className="knopf" disabled={!werte} onClick={() => werte && onFertig(werte, favorit)}>Eintragen</button></div>
    </>
  );
}
