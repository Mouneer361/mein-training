import { produktLesen, type Lebensmittel } from '../domain/essen';

type Zeile = [string, number, number, number | null, number | null];
let geladen: Promise<Lebensmittel[]> | undefined;

/** Deutsche Lebensmittel (BLS), erst bei Bedarf geladen. Liegt auch ohne Internet bereit. */
export function lebensmittelLaden(): Promise<Lebensmittel[]> {
  geladen ??= fetch('./daten/lebensmittel.json')
    .then((r) => (r.ok ? (r.json() as Promise<{ daten: Zeile[] }>) : Promise.reject(new Error(String(r.status)))))
    .then(({ daten }) => daten.map(([name, kcal, eiweissG, kh, fett]) => ({ name, kcal, eiweissG, kohlenhydrateG: kh ?? undefined, fettG: fett ?? undefined })));
  geladen.catch(() => (geladen = undefined));
  return geladen;
}

/** Fragt Open Food Facts. Gesendet wird nur die Zahl vom Strichcode. */
export async function produktHolen(code: string): Promise<Lebensmittel> {
  if (!/^\d{8,14}$/.test(code)) throw new Error('Das ist kein gültiger Strichcode.');
  let r: Response;
  try {
    r = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_de,brands,nutriments`,
      { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12_000) },
    );
  } catch {
    throw new Error('Keine Verbindung zur Produktsuche. Trag die Werte von der Packung ein.');
  }
  if (r.status !== 404 && !r.ok) throw new Error('Die Produktsuche antwortet gerade nicht. Versuch es gleich noch einmal.');
  const p = r.ok ? produktLesen(await r.json()) : undefined;
  if (!p) throw new Error('Dieses Produkt ist nicht (vollständig) bekannt. Trag die Werte von der Packung ein.');
  return p;
}
