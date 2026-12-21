/**
 * Nur ein Fenster der App arbeitet mit der Datenbank, immer das zuletzt benutzte.
 *
 * Grund (am Pixel gemessen, 21.12.2026): Friert Android ein zweites Fenster (z. B. den Browser-Tab
 * neben der installierten App) mitten in einer Abfrage ein, hängen alle Lesezugriffe des sichtbaren.
 */
export function nurEinFenster(abgeben: () => void): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const ich = crypto.randomUUID();
  const kanal = new BroadcastChannel('mein-training-fenster');
  let abgegeben = false;
  const melden = () => kanal.postMessage(ich);
  kanal.onmessage = (e) => {
    if (abgegeben || e.data === ich) return;
    abgegeben = true;
    abgeben();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (abgegeben) location.reload();
    else melden();
  });
  melden();
}
