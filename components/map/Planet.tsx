/** Shared SVG defs for planets: one shading overlay, reused by every body. */
export function PlanetDefs() {
  return (
    <defs>
      <radialGradient id="planet-shade" cx="34%" cy="30%" r="75%">
        <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
        <stop offset="0.35" stopColor="#000" stopOpacity="0.05" />
        <stop offset="0.8" stopColor="#000" stopOpacity="0.62" />
        <stop offset="1" stopColor="#000" stopOpacity="0.85" />
      </radialGradient>
      <radialGradient id="planet-haze" cx="50%" cy="50%" r="50%">
        <stop offset="0.7" stopColor="#a0c4ca" stopOpacity="0.14" />
        <stop offset="1" stopColor="#a0c4ca" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** A shaded body in a theme's hue. Purely visual. */
export function Planet({ cx, cy, r, hue, haze = true }: { cx: number; cy: number; r: number; hue: string; haze?: boolean }) {
  return (
    <g aria-hidden="true">
      {haze && <circle cx={cx} cy={cy} r={r * 1.35} fill="url(#planet-haze)" />}
      <circle cx={cx} cy={cy} r={r} style={{ fill: hue }} />
      <circle cx={cx} cy={cy} r={r} fill="url(#planet-shade)" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(228,235,235,0.18)" strokeWidth="1" />
    </g>
  );
}

/** A lesson marker: a four-point star. */
export function starPath(x: number, y: number, s: number): string {
  const i = s * 0.32;
  return `M${x} ${y - s} L${x + i} ${y - i} L${x + s} ${y} L${x + i} ${y + i} L${x} ${y + s} L${x - i} ${y + i} L${x - s} ${y} L${x - i} ${y - i} Z`;
}
