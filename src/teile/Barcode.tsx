import { useEffect, useRef, useState } from 'react';

interface Leser {
  detect(bild: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
declare global {
  interface Window {
    BarcodeDetector?: new (o: { formats: string[] }) => Leser;
  }
}

/** Kamera sucht nach einem Strichcode. Zahl eintippen geht immer. */
export function Barcode({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const melden = useRef(onCode);
  melden.current = onCode;
  const [fehler, setFehler] = useState('');
  const [zahl, setZahl] = useState('');

  useEffect(() => {
    let strom: MediaStream | undefined;
    let uhr: ReturnType<typeof setTimeout> | undefined;
    let vorbei = false;
    async function los() {
      if (!window.BarcodeDetector || !navigator.mediaDevices) {
        setFehler('Der Scanner geht auf diesem Gerät nicht. Tippe die Zahl unter dem Strichcode ein.');
        return;
      }
      try {
        const leser = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] });
        strom = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (vorbei || !video.current) return stopp();
        video.current.srcObject = strom;
        await video.current.play();
        let aussetzer = 0;
        const suchen = async () => {
          if (vorbei || !video.current) return;
          try {
            const code = (await leser.detect(video.current))[0]?.rawValue;
            aussetzer = 0;
            if (vorbei) return;
            if (code) return melden.current(code);
          } catch {
            if (++aussetzer === 10) setFehler('Der Scanner antwortet nicht. Tippe die Zahl ein.');
          }
          uhr = setTimeout(() => void suchen(), 200);
        };
        void suchen();
      } catch {
        if (!vorbei) setFehler('Keine Kamera erlaubt. Tippe die Zahl unter dem Strichcode ein.');
      }
    }
    function stopp() {
      strom?.getTracks().forEach((t) => t.stop());
    }
    void los();
    return () => {
      vorbei = true;
      clearTimeout(uhr);
      stopp();
    };
  }, []);

  const gut = /^\d{8,14}$/.test(zahl.trim());
  return (
    <>
      {fehler ? <p className="warnung" role="alert">{fehler}</p> : <video ref={video} className="kamera" muted playsInline aria-label="Kamerabild" />}
      <label className="feld">Oder Zahl eintippen<input inputMode="numeric" autoComplete="off" value={zahl} onChange={(e) => setZahl(e.target.value)} /></label>
      <div className="knoepfe"><button type="button" className="knopf" disabled={!gut} onClick={() => onCode(zahl.trim())}>Suchen</button></div>
    </>
  );
}
