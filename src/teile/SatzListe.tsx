import { useState } from 'react';
import { db } from '../db/db';
import { satzText } from '../domain/training';
import type { Satz, Uebung } from '../domain/types';
import { SatzEingabe } from './SatzEingabe';

/** Eingetragene Sätze; Antippen öffnet die Korrektur. */
export function SatzListe({ saetze, uebung, rekorde }: { saetze: Satz[]; uebung: Uebung; rekorde?: Map<number, string> }) {
  const [offen, setOffen] = useState<number>();
  if (!saetze.length) return null;
  return (
    <ul className="saetze">
      {saetze.map((s) => (
        <li key={s.id}>
          <button type="button" className="aufklapp" aria-expanded={offen === s.id} onClick={() => setOffen(offen === s.id ? undefined : s.id)}>
            <span>{satzText(s, uebung)}{rekorde?.has(s.id!) && <span className="rekord"><br />🏆 {rekorde.get(s.id!)}</span>}</span>
            <span className="leise">
              {[s.aufwaermen && 'Aufwärmen', s.rir != null && `${s.rir === 4 ? '4+' : s.rir} übrig`].filter(Boolean).join(' · ') || 'ändern'}
            </span>
          </button>
          {offen === s.id && (
            <div className="bearbeiten">
              <SatzEingabe
                uebung={uebung}
                start={s}
                knopf="Änderung speichern"
                onSpeichern={(neu) => {
                  // Erst leeren, damit eine entfernte Angabe (z. B. "übrig") auch wirklich weg ist.
                  void db.saetze.update(s.id!, { rir: undefined, ...neu }).then(() => setOffen(undefined));
                }}
              />
              <div className="reihe">
                <button
                  type="button"
                  className="knopf klein gefahr"
                  onClick={() => {
                    if (confirm('Diesen Satz löschen?')) void db.saetze.delete(s.id!);
                  }}
                >
                  Satz löschen
                </button>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
