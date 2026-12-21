import { useEffect, useRef } from 'react';

/** Hält den Bildschirm an, solange `aktiv` ist (sonst kommt das Pausen-Signal nicht an). */
export function useWachbleiben(aktiv: boolean): void {
  useEffect(() => {
    if (!aktiv || !('wakeLock' in navigator)) return;
    let sperre: WakeLockSentinel | undefined;
    let vorbei = false;
    const holen = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const neu = await navigator.wakeLock.request('screen');
        if (vorbei) void neu.release();
        else sperre = neu;
      } catch {
        // Zum Beispiel im Energiesparmodus nicht erlaubt.
      }
    };
    void holen();
    document.addEventListener('visibilitychange', holen);
    return () => {
      vorbei = true;
      document.removeEventListener('visibilitychange', holen);
      void sperre?.release();
    };
  }, [aktiv]);
}

// Zurück-Taste: schließt die oberste geöffnete Ansicht statt die App.
const stapel: (() => void)[] = [];
let ignorieren = 0;
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (ignorieren > 0) ignorieren--;
    else stapel.pop()?.();
  });
}

export function useZurueckTaste(schliessen: () => void): void {
  const aktuell = useRef(schliessen);
  useEffect(() => {
    aktuell.current = schliessen;
  });
  useEffect(() => {
    const f = () => aktuell.current();
    stapel.push(f);
    history.pushState(null, '');
    return () => {
      const i = stapel.indexOf(f);
      if (i < 0) return;
      stapel.splice(i, 1);
      ignorieren++;
      history.back();
    };
  }, []);
}
