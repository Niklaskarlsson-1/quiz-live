/** Rumskoden som fyra bokstavsbrickor. Ren dekor: texten för skärmläsare läggs bredvid. */
export function CodeTiles({ code }: { code: string }) {
  return (
    <span className="tiles" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <span key={i} className={`tile${code[i] ? '' : ' empty'}${i === code.length ? ' next' : ''}`}>
          {code[i] ?? ''}
        </span>
      ))}
    </span>
  );
}
