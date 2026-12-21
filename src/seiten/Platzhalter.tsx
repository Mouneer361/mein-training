export function Platzhalter({ titel, text }: { titel: string; text: string }) {
  return (
    <>
      <h1>{titel}</h1>
      <div className="karte">
        <p className="leise">{text}</p>
      </div>
    </>
  );
}
