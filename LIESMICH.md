# Fitness-App – technisches Fundament

Der Plan steht im privaten Masterplan (liegt nicht in diesem Repository). Diese Datei erklärt, wie das Projekt aufgebaut ist.

## Befehle (im Ordner `App`)

| Befehl | Zweck |
|---|---|
| `npm run check` | Code prüfen (TypeScript) und alle Tests laufen lassen. **Vor jeder Änderung grün, nach jeder Änderung grün.** |
| `npm run build` | Fertige App nach `dist\` bauen (inkl. Offline-Funktion). |
| `npm run preview` | Gebaute App unter `http://127.0.0.1:4173` ansehen. |
| `npm run dev` | Entwicklungsmodus unter `http://127.0.0.1:5173`. |

Git liegt unter `C:\Program Files\Git\cmd\git.exe` (in alten Fenstern noch nicht im PATH).

## Aufbau

- `src\domain\types.ts` – das Datenmodell (was gespeichert wird).
- `src\domain\progression.ts` – Gewichtsvorschlag (doppelte Progression), geschätztes Maximalgewicht.
- `src\domain\training.ts` – Ablaufregeln: Vorbelegung des nächsten Satzes, Pausen, Einstieg, Hantelstufen zu Hause.
- `src\domain\auswertung.ts` – Sätze pro Muskel, Rekorde, Stillstand, Dauer, Wochenblick.
- `src\domain\essen.ts` – Portionen, Suche, Open Food Facts lesen, Verbrauch schätzen.
- `src\domain\bericht.ts` – Wochenbericht als Text, Plan aus JSON prüfen.
- `src\domain\ernaehrung.ts` – Kalorienbedarf, Nährstoffziele, 7-Tage-Gewichtsschnitt.
- `src\db\db.ts` – lokale Datenbank (IndexedDB über Dexie). **Bestehende `version(n)` nie ändern**, immer eine neue Version mit `upgrade` ergänzen.
- `src\db\training.ts` – Training starten, Satz speichern, tauschen, beenden, löschen. Ein Training ohne `ende` läuft gerade.
- `src\db\sicherung.ts` – Sicherung als Datei speichern und einspielen.
- `src\data\uebungen.ts`, `plaene.ts` – 77 Übungen und 4 Plan-Vorlagen. Neue Einträge kommen beim nächsten Start automatisch dazu; Übungs-IDs nie umbenennen (Sätze verweisen darauf).
- `src\seiten\` – die Bildschirme. `src\App.tsx` – Menüleiste.
- `src\teile\` – Bausteine (Satz-Formular, Pausen-Timer, Übungsauswahl). `src\geraet\` – Bildschirm wach halten, Signal, Zurück-Taste, App-Update (lädt nie von selbst neu).
- `werkzeuge\veroeffentlichen.sh` – testet, baut und stellt die App online (GitHub Pages, Zweig `gh-pages`).
- `werkzeuge\icons_bauen.py` – erzeugt die App-Symbole.
- `*.test.ts` – Tests (Rechenlogik, Stammdaten, Datenbank, Sicherung).

## Fremde Inhalte

Bilder (`public\uebungen`, CC BY-SA 4.0), Lebensmittel (`public\daten`, BLS 4.0, CC BY 4.0) und Körperkarte (`src\data\koerper.ts`, Apache-2.0). Die Quellen stehen in den `LIZENZ.txt` und in der App unter „Mehr“. Barcode-Daten kommen live von Open Food Facts (ODbL) und werden nicht mit dem BLS vermischt.

## Technik

React 19, TypeScript, Vite 8, vite-plugin-pwa (Offline), Dexie (Datenbank), Vitest + fake-indexeddb (Tests). `@mediapipe/tasks-vision` war für den Form-Check gedacht (zurückgestellt) und ist nicht eingebaut.
