/** A text in Cyrillic to be read, set like a street sign (or a note, in the handwriting lesson). */
export function CyrillicSign({ text }: { text: string }) {
  return (
    <p className="cyr-sign cyr" lang="sr-Cyrl">
      {text}
    </p>
  );
}
