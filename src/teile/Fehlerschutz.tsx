import { Component, type ReactNode } from 'react';

/** Zeigt bei einem Programmfehler einen Ausweg statt eines leeren Bildschirms. */
export class Fehlerschutz extends Component<{ children: ReactNode }, { fehler?: Error }> {
  state: { fehler?: Error } = {};

  static getDerivedStateFromError(fehler: Error) {
    return { fehler };
  }

  render() {
    if (!this.state.fehler) return this.props.children;
    return (
      <div className="seite">
        <h1>Da ging etwas schief</h1>
        <p>Deine eingetragenen Sätze sind gespeichert.</p>
        <button type="button" className="knopf" onClick={() => location.reload()}>App neu laden</button>
        <p className="leise">{String(this.state.fehler)}</p>
      </div>
    );
  }
}
