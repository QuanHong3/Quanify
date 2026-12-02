import { SURFACES, type Surface } from "@/lib/domain/types";

/**
 * Planets drawn in SVG: an original surface for every theme, generated from
 * noise seeded by the theme id, so each planet looks the same every visit and
 * different from its neighbours. Every planet is drawn around (0, 0); the
 * caller positions it with a transform.
 */

/** A small stable hash, for seeding a planet's surface from its id. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 9973;
}

const safe = (text: string) => text.replace(/[^a-zA-Z0-9_-]/g, "");

/** Shared defs: the day/night shading every body uses. Render once per SVG. */
export function PlanetDefs() {
  return (
    <defs>
      <radialGradient id="planet-shade" cx="34%" cy="30%" r="78%">
        <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
        <stop offset="0.38" stopColor="#000" stopOpacity="0" />
        <stop offset="0.78" stopColor="#000" stopOpacity="0.58" />
        <stop offset="1" stopColor="#000" stopOpacity="0.9" />
      </radialGradient>
      <radialGradient id="planet-haze" cx="50%" cy="50%" r="50%">
        <stop offset="0.66" stopColor="#a0c4ca" stopOpacity="0.16" />
        <stop offset="1" stopColor="#a0c4ca" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}


/** Noise settings per surface kind, scaled to the planet's size so detail stays even. */
function noiseFor(surface: Surface, r: number) {
  switch (surface) {
    case "bands":
      return { type: "fractalNoise", freq: `${(0.35 / r).toFixed(4)} ${(5.2 / r).toFixed(4)}`, octaves: 3, dark: [2.6, -1.18], light: [2.4, -1.3] };
    case "rock":
      return { type: "fractalNoise", freq: (3.4 / r).toFixed(4), octaves: 5, dark: [3.2, -1.45], light: [2.6, -1.42] };
    case "storm":
      return { type: "turbulence", freq: `${(1.1 / r).toFixed(4)} ${(2.2 / r).toFixed(4)}`, octaves: 4, dark: [2.2, -0.55], light: [1.8, -0.9] };
    case "ice":
      return { type: "fractalNoise", freq: (1.6 / r).toFixed(4), octaves: 4, dark: [1.8, -0.9], light: [3.0, -1.3] };
  }
}

/** The pattern a planet shows when the owner hasn't picked one. */
export function autoSurface(id: string): Surface {
  return SURFACES[seedOf(id) % SURFACES.length];
}

/**
 * A theme planet: its hue, a noise surface (bands, rock, storm or ice: the
 * owner's pick, or chosen by its id), a ring on some, then shading and a thin
 * rim. With an image, the owner's own picture replaces the hue and pattern.
 */
export function Planet({
  id,
  r,
  hue,
  haze = true,
  surface: chosen = null,
  image = null,
}: {
  id: string;
  r: number;
  hue: string;
  haze?: boolean;
  surface?: Surface | null;
  /** URL of the owner's own picture for this planet. */
  image?: string | null;
}) {
  const seed = seedOf(id);
  const surface = chosen ?? autoSurface(id);
  const ringed = !image && (surface === "ice" || seed % 5 === 0);
  const n = noiseFor(surface, r);
  const key = `${safe(id)}-${Math.round(r)}-${surface}`;
  const tilt = -14 - (seed % 18);
  const ringRx = r * 1.85;
  const ringRy = r * 0.38;
  const big = r * 3;

  const ring = (
    <ellipse
      rx={ringRx}
      ry={ringRy}
      fill="none"
      style={{ stroke: hue }}
      strokeOpacity="0.55"
      strokeWidth={Math.max(2, r * 0.11)}
    />
  );

  return (
    <g aria-hidden="true">
      <defs>
        <filter id={`tex-${key}`} filterUnits="userSpaceOnUse" x={-r} y={-r} width={r * 2} height={r * 2}>
          <feTurbulence type={n.type as "fractalNoise" | "turbulence"} baseFrequency={n.freq} numOctaves={n.octaves} seed={seed} result="noise" />
          <feColorMatrix
            in="noise"
            type="matrix"
            values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${n.dark[0]} 0 0 0 ${n.dark[1]}`}
            result="dark"
          />
          <feColorMatrix
            in="noise"
            type="matrix"
            values={`0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 ${n.light[0]} 0 0 ${n.light[1]}`}
            result="light"
          />
          <feMerge result="surface">
            <feMergeNode in="dark" />
            <feMergeNode in="light" />
          </feMerge>
          <feComposite in="surface" in2="SourceAlpha" operator="in" />
        </filter>
        {image && (
          <clipPath id={`disc-${key}`} clipPathUnits="userSpaceOnUse">
            <circle r={r} />
          </clipPath>
        )}
        {ringed && (
          <clipPath id={`front-${key}`} clipPathUnits="userSpaceOnUse">
            <rect x={-big} y={0} width={big * 2} height={big} />
          </clipPath>
        )}
      </defs>

      {haze && <circle r={r * 1.32} fill="url(#planet-haze)" />}
      {ringed && <g transform={`rotate(${tilt})`}>{ring}</g>}
      <circle r={r} style={{ fill: hue }} />
      {image ? (
        <image
          href={image}
          x={-r}
          y={-r}
          width={r * 2}
          height={r * 2}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#disc-${key})`}
        />
      ) : (
        <circle r={r} fill="#000" filter={`url(#tex-${key})`} opacity="0.75" />
      )}
      <circle r={r} fill="url(#planet-shade)" opacity={image ? 0.8 : 1} />
      <circle r={r} fill="none" stroke="rgba(228,235,235,0.2)" strokeWidth="1" />
      {ringed && (
        <g transform={`rotate(${tilt})`} clipPath={`url(#front-${key})`}>
          {ring}
        </g>
      )}
    </g>
  );
}

/** ME: a blue, watery planet with drifting clouds and a thin atmosphere. */
export function MePlanet({ r, className, cloudsClassName }: { r: number; className?: string; cloudsClassName?: string }) {
  return (
    <g aria-hidden="true" className={className}>
      <defs>
        <radialGradient id="me-ocean" cx="40%" cy="36%" r="70%">
          <stop offset="0" stopColor="#3f9fd0" />
          <stop offset="0.55" stopColor="#1d5f8f" />
          <stop offset="1" stopColor="#0b2a45" />
        </radialGradient>
        <radialGradient id="me-air" cx="50%" cy="50%" r="50%">
          <stop offset="0.78" stopColor="#7cc8ee" stopOpacity="0" />
          <stop offset="0.86" stopColor="#7cc8ee" stopOpacity="0.32" />
          <stop offset="1" stopColor="#7cc8ee" stopOpacity="0" />
        </radialGradient>
        <filter id="me-water" filterUnits="userSpaceOnUse" x={-r} y={-r} width={r * 2} height={r * 2}>
          <feTurbulence type="fractalNoise" baseFrequency={(2.4 / r).toFixed(4)} numOctaves={4} seed={7} result="noise" />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 0.62  0 0 0 0 0.86  0 0 0 0 0.95  2.4 0 0 0 -1.05"
            result="shallows"
          />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 0.02  0 0 0 0 0.1  0 0 0 0 0.22  0 0 -2.4 0 1.0"
            result="deeps"
          />
          <feMerge result="water">
            <feMergeNode in="deeps" />
            <feMergeNode in="shallows" />
          </feMerge>
          <feComposite in="water" in2="SourceAlpha" operator="in" />
        </filter>
        <filter id="me-cloud" filterUnits="userSpaceOnUse" x={-r} y={-r} width={r * 2} height={r * 2}>
          <feTurbulence type="fractalNoise" baseFrequency={`${(1.2 / r).toFixed(4)} ${(2.8 / r).toFixed(4)}`} numOctaves={4} seed={31} result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 3.2 0 0 -1.62" result="cloud" />
          <feComposite in="cloud" in2="SourceAlpha" operator="in" />
        </filter>
      </defs>
      <circle r={r * 1.18} fill="url(#me-air)" />
      <circle r={r} fill="url(#me-ocean)" />
      <circle r={r} fill="#000" filter="url(#me-water)" opacity="0.7" />
      <g className={cloudsClassName}>
        <circle r={r} fill="#000" filter="url(#me-cloud)" opacity="0.85" />
      </g>
      <circle r={r} fill="url(#planet-shade)" />
      <circle r={r} fill="none" stroke="rgba(140,210,240,0.45)" strokeWidth="1.5" />
    </g>
  );
}

/** A lesson marker: a four-point star. */
export function starPath(x: number, y: number, s: number): string {
  const i = s * 0.32;
  return `M${x} ${y - s} L${x + i} ${y - i} L${x + s} ${y} L${x + i} ${y + i} L${x} ${y + s} L${x - i} ${y + i} L${x - s} ${y} L${x - i} ${y - i} Z`;
}
