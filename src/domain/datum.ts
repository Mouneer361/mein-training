const p = (n: number) => String(n).padStart(2, '0');

/** Kalendertag in Ortszeit, z. B. "2026-12-22". */
export const tagDatum = (d = new Date()) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;

export function tagPlus(datum: string, tage: number): string {
  const [j, m, t] = datum.split('-').map(Number);
  return tagDatum(new Date(j, m - 1, t + tage));
}

export const tageZwischen = (von: string, bis: string) =>
  Math.round((Date.parse(bis.slice(0, 10) + 'T00:00:00Z') - Date.parse(von.slice(0, 10) + 'T00:00:00Z')) / 86400000);

export const datumKurz = (datum: string) => {
  const [j, m, t] = datum.slice(0, 10).split('-').map(Number);
  return new Date(j, m - 1, t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
};
