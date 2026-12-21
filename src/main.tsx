import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { db, speicherSichern, stammdatenEinspielen } from './db/db';
import { UEBUNGEN } from './data/uebungen';
import { PLAENE } from './data/plaene';
import { updateEinrichten } from './geraet/update';
import './styles.css';

updateEinrichten();

async function start() {
  const wurzel = createRoot(document.getElementById('root')!);
  try {
    await stammdatenEinspielen(db, UEBUNGEN, PLAENE);
    void speicherSichern();
    wurzel.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  } catch (fehler) {
    console.error(fehler);
    wurzel.render(
      <div className="seite">
        <h1>Die App konnte nicht starten</h1>
        <p>Der Datenspeicher des Browsers ist nicht erreichbar (z. B. im privaten Modus).</p>
        <p className="leise">{String(fehler)}</p>
      </div>,
    );
  }
}

void start();
