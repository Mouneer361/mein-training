/** Ganzer Bildschirm mit einer Erklärung und einem Knopf zum Neuladen. */
export function Hinweis({ titel, text, knopf }: { titel: string; text: string; knopf: string }) {
  return (
    <div className="seite">
      <h1>{titel}</h1>
      <p>{text}</p>
      <div className="knoepfe">
        <button type="button" className="knopf" onClick={() => location.reload()}>{knopf}</button>
      </div>
    </div>
  );
}
