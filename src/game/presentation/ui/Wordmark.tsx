// Hand-lettered 7-row display alphabet. The speed stripes and outline share its grid.
const letters: Record<string, number[]> = {
  P: [126, 127, 99, 127, 126, 96, 96],
  I: [7, 7, 7, 7, 7, 7, 7],
  X: [99, 99, 54, 28, 54, 99, 99],
  E: [127, 127, 96, 126, 96, 127, 127],
  L: [96, 96, 96, 96, 96, 127, 127],
  D: [126, 127, 99, 99, 99, 127, 126],
  R: [126, 127, 99, 127, 124, 110, 103],
  A: [62, 127, 99, 127, 127, 99, 99],
  G: [62, 127, 96, 111, 99, 127, 62],
};
function lettering(word: string, origin: number) {
  let x = origin,
    path = "";
  for (const letter of word) {
    const width = letter === "I" ? 3 : 7;
    letters[letter].forEach((bits, row) => {
      for (let col = 0; col < width; col++)
        if (bits & (1 << (width - 1 - col))) path += "M" + (x + col) + " " + row + "h1v1h-1z";
    });
    x += width + 1;
  }
  return path;
}
const pixel = lettering("PIXEL", 0),
  drag = lettering("DRAG", 37);
export function Wordmark() {
  return (
    <svg className="wordmark" viewBox="-10 -1 88 11" role="img" aria-label="PixelDrag">
      <g transform="skewX(-14)" strokeLinejoin="miter">
        <path d="M-8 1h7v1h-7zM-6 3h5v1h-5zM-4 5h3v1h-3z" fill="#39efff" />
        <path d="M69 5h7v1h-7zM69 3h5v1h-5zM69 1h3v1h-3z" fill="#ff386b" />
        <path d={pixel + drag} stroke="#090e28" strokeWidth="1.4" transform="translate(0 .6)" />
        <path d={pixel} transform="translate(0 .7)" fill="#6182bf" />
        <path d={drag} transform="translate(0 .7)" fill="#a32b62" />
        <path d={pixel} fill="#f4fbff" stroke="#f4fbff" strokeWidth=".055" />
        <path d={drag} fill="#ff3e65" stroke="#ff3e65" strokeWidth=".055" />
      </g>
    </svg>
  );
}
export function Helmet() {
  return (
    <svg className="helmet" aria-hidden="true" viewBox="0 0 24 24" shapeRendering="crispEdges">
      <path fill="#050922" d="M7 1h9v1h3v2h2v4h2v6h-2v2h2v6H5v-2H3v-3H1V7h2V4h2V2h2z" />
      <path fill="#8d9dc5" d="M7 3h10v1h2v2h1v3h-9v5h3v2h5v1h2v3H7v-2H5v-1H3V8h1V6h2V4h1z" />
      <path fill="white" d="M8 3h8v1h2v1H9v2H7v3H4V7h2V5h2zm1 12h3v2h6v2h-6v-1H9z" />
      <path fill="#ff315a" d="M11 3h4v2h-3v2H9v4H7V7h2V5h2zM3 12h6v2H3zm2 3h4v2H5z" />
      <path fill="#102553" d="M10 7h11v7h-9v-2h-2z" />
      <path fill="#1dcdea" d="M12 8h9v2h-3v2h-6z" />
      <path fill="#ccffff" d="M13 8h4v1h-2v1h-2z" />
    </svg>
  );
}
