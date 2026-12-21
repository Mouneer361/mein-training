import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { db, speicherSichern, stammdatenEinspielen } from './db/db';
import { UEBUNGEN } from './data/uebungen';
import { PLAENE } from './data/plaene';
import { nurEinFenster } from './geraet/einzeln';
import { updateEinrichten } from './geraet/update';
import { Fehlerschutz } from './teile/Fehlerschutz';
import { Hinweis } from './teile/Hinweis';
import './styles.css';

const wurzel = createRoot(document.getElementById('root')!);
let abgegeben = false;

updateEinrichten();
nurEinFenster(() => {
  abgegeben = true;
  // Erst die Oberfläche weg, dann die Datenbank zu, sonst melden offene Abfragen Fehler.
  wurzel.render(<Hinweis titel="In einem anderen Fenster offen" text="Die App läuft gerade in einem anderen Fenster." knopf="Hier weitermachen" />);
  setTimeout(() => db.close(), 0);
});

async function start() {
  const langsam = setTimeout(() => {
    if (!abgegeben) {
      wurzel.render(
        <Hinweis titel="Einen Moment …" text="Falls es nicht weitergeht: Schließe andere Fenster und Browser-Tabs mit dieser App und lade neu." knopf="Neu laden" />,
      );
    }
  }, 4000);
  try {
    await stammdatenEinspielen(db, UEBUNGEN, PLAENE);
    if (abgegeben) return;
    void speicherSichern();
    wurzel.render(
      <StrictMode>
        <Fehlerschutz>
          <App />
        </Fehlerschutz>
      </StrictMode>,
    );
  } catch (fehler) {
    if (abgegeben) return;
    console.error(fehler);
    wurzel.render(
      <div className="seite">
        <h1>Die App konnte nicht starten</h1>
        <p>Der Datenspeicher des Browsers ist nicht erreichbar (z. B. im privaten Modus).</p>
        <p className="leise">{String(fehler)}</p>
      </div>,
    );
  } finally {
    clearTimeout(langsam);
  }
}

void start();
