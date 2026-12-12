"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { moveTheme } from "@/lib/library/actions";
import type { Surface } from "@/lib/domain/types";
import { arcAround, arcPath } from "@/lib/map/arc";
import { ME_R, TILT, clampOffset, orbitDistance, stageFor } from "@/lib/map/layout";
import { MePlanet, Planet, PlanetDefs } from "./Planet";
import styles from "./SolarMap.module.css";

export interface MapPlanet {
  id: string;
  name: string;
  hue: string;
  r: number;
  /** Offset from the centre planet. */
  x: number;
  y: number;
  /** Spoken description: what the theme holds. */
  description: string;
  /** What the owner wrote about the theme; shown as a tooltip on hover. */
  blurb: string | null;
  surface: Surface | null;
  /** URL of the owner's own picture, if any. */
  image: string | null;
}

/** A seeded random stream, so the star field is the same on server and client. */
function random(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const STARS = (() => {
  const next = random(20261202);
  return Array.from({ length: 170 }, () => ({
    x: next(),
    y: next(),
    r: next() < 0.88 ? 0.5 + next() * 0.7 : 1.3 + next() * 0.7,
    o: 0.25 + next() * 0.6,
  }));
})();

/** Straight chart lines through the centre, like the grid of a navigation chart. */
const CHART_ANGLES = [0, 28, 62, 90, 118, 152];

/** Opening a planet: pulse and light rings, then the camera dives in and the view fills with its colour. */
const OPEN_MS = 1250;
const DRAG_THRESHOLD = 6;

export function SolarMap({
  planets,
  self,
  readOnly = false,
  links = [],
  innerThemes = [],
  arrivedId,
  unnamed = false,
  namedNow = false,
}: {
  /** A new account's centre has no name yet: it can't be opened, and shows no label. */
  unnamed?: boolean;
  /** The centre was just named: its label fades in. */
  namedNow?: boolean;
  /** A theme just created: its planet is shown arriving in its orbit. */
  arrivedId?: string;
  /** Themes with a connection between two of their own things (the self theme means QUAN). */
  innerThemes?: string[];
  planets: MapPlanet[];
  /** Connections the owner drew, as pairs of theme ids (the self theme means QUAN). */
  links?: { a: string; b: string }[];
  /** Visitors can look and open, but not move planets. */
  readOnly?: boolean;
  /** The self theme behind QUAN. */
  self: { id: string; name: string; description: string };
}) {
  const router = useRouter();
  const svgRef = useRef<SVGSVGElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [positions, setPositions] = useState(
    () => new Map(planets.map((p) => [p.id, { x: p.x, y: p.y }])),
  );
  const [dragging, setDragging] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [, startSaving] = useTransition();
  const drag = useRef<{
    id: string;
    pointer: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const justDragged = useRef(false);
  const keySave = useRef<ReturnType<typeof setTimeout> | null>(null);

  // New themes or a fresh server render bring new defaults; keep what the owner is holding.
  useEffect(() => {
    setPositions((old) => {
      const next = new Map<string, { x: number; y: number }>();
      for (const p of planets)
        next.set(
          p.id,
          drag.current?.id === p.id ? (old.get(p.id) ?? p) : { x: p.x, y: p.y },
        );
      return next;
    });
  }, [planets]);

  // The stage fits the saved layout; it doesn't zoom while a planet is being dragged.
  const stage = useMemo(
    () => stageFor(planets, planets.map((p) => p.r)),
    [planets],
  );
  const STAGE = stage;
  const CENTER = { x: stage.width / 2, y: stage.height / 2 };
  const k = stage.scale;
  const outer = Math.max(560, ...planets.map((p) => orbitDistance(p) + 90));

  // On a narrow screen the chart is wider than the view: start centred on ME.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollWidth > el.clientWidth)
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  const placed = useMemo(
    () =>
      planets.map((p) => {
        const o = clampOffset(positions.get(p.id) ?? p, p.r, stage);
        return { ...p, ox: o.x, oy: o.y, x: stage.width / 2 + o.x, y: stage.height / 2 + o.y };
      }),
    [planets, positions, stage],
  );

  const toStage = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return null;
    const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: pt.x, y: pt.y };
  };

  const save = (id: string, x: number, y: number) => {
    startSaving(async () => {
      await moveTheme(id, x, y);
    });
  };

  const open = (id: string) => {
    if (opening) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduced) {
      router.push(`/map/${id}`);
      return;
    }
    setOpening(id);
    window.setTimeout(() => router.push(`/map/${id}`), OPEN_MS);
  };

  const onPointerDown = (e: React.PointerEvent, id: string) => {
    if (readOnly || e.button !== 0 || opening) return;
    drag.current = {
      id,
      pointer: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent, planet: MapPlanet) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    if (
      !d.moved &&
      Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD
    )
      return;
    if (!d.moved) {
      d.moved = true;
      setDragging(d.id);
    }
    const pt = toStage(e.clientX, e.clientY);
    if (!pt) return;
    const next = clampOffset({ x: pt.x - CENTER.x, y: pt.y - CENTER.y }, planet.r, stage);
    setPositions((old) => new Map(old).set(d.id, next));
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    if (d.moved) {
      justDragged.current = true;
      setDragging(null);
      const pos = positions.get(d.id);
      if (pos) save(d.id, pos.x, pos.y);
    }
  };

  const onClick = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    open(id);
  };

  // Arrow keys move a focused planet; Enter opens it (the link's own behaviour).
  const onKeyDown = (e: React.KeyboardEvent, planet: MapPlanet) => {
    if (readOnly) return;
    const step = (e.shiftKey ? 40 : 10) * k;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = delta[e.key];
    if (!move) return;
    e.preventDefault();
    const cur = positions.get(planet.id) ?? planet;
    const next = clampOffset({ x: cur.x + move[0], y: cur.y + move[1] }, planet.r, stage);
    setPositions((old) => new Map(old).set(planet.id, next));
    if (keySave.current) clearTimeout(keySave.current);
    keySave.current = setTimeout(() => save(planet.id, next.x, next.y), 500);
  };

  const target = !opening
    ? null
    : opening === self.id
      ? { x: CENTER.x, y: CENTER.y, r: ME_R }
      : placed.find((p) => p.id === opening);
  const openingHue = opening === self.id ? "var(--quan)" : (placed.find((p) => p.id === opening)?.hue ?? "var(--ink)");

  // Same transform shape at rest and when opening, so the zoom glides straight to the planet.
  const camera = {
    transform: target
      ? `translate(${CENTER.x}px, ${CENTER.y}px) scale(${Math.max(4, 260 / target.r) * k}) translate(${-target.x}px, ${-target.y}px)`
      : `translate(${CENTER.x}px, ${CENTER.y}px) scale(1) translate(${-CENTER.x}px, ${-CENTER.y}px)`,
  };

  return (
    <div ref={scrollRef} className={styles.scroller}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        className={`${styles.svg} ${opening ? styles.isOpening : ""} ${dragging ? styles.isDragging : ""}`}
        style={{ "--k": k } as React.CSSProperties}
        role="group"
        aria-label="Your themes as planets around Quan"
      >
        <PlanetDefs />
        <defs>
          {/* A soft round light, for the shine: cheaper on phones than a blur filter. */}
          <radialGradient id="shine-g" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="shine-fade" maskContentUnits="objectBoundingBox">
            <rect width="1" height="1" fill="url(#shine-g)" />
          </mask>
          <radialGradient id="core-light" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#4aa8d8" stopOpacity="0.2" />
            <stop offset="1" stopColor="#4aa8d8" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g className={styles.camera} style={camera}>
          {/* Deep background: nebula, stars, chart lines */}
          <g className={styles.backdrop} aria-hidden="true">
            {/* Pre-rendered nebula (public/map-nebula.webp): a live noise filter this
                size made the map lag on phones. */}
            <image
              href="/map-nebula.webp"
              width={STAGE.width}
              height={STAGE.height}
              preserveAspectRatio="none"
            />
            <ellipse
              cx={CENTER.x}
              cy={CENTER.y}
              rx={420}
              ry={300}
              fill="url(#core-light)"
            />
            {STARS.map((s, i) => (
              <circle
                key={i}
                cx={s.x * STAGE.width}
                cy={s.y * STAGE.height}
                r={s.r * Math.sqrt(k)}
                className={styles.star}
                style={
                  {
                    opacity: s.o,
                  } as React.CSSProperties
                }
              />
            ))}
            {CHART_ANGLES.map((deg) => {
              const a = (deg * Math.PI) / 180;
              const len = 900 * k;
              return (
                <line
                  key={deg}
                  x1={CENTER.x - Math.cos(a) * len}
                  y1={CENTER.y - Math.sin(a) * len * TILT}
                  x2={CENTER.x + Math.cos(a) * len}
                  y2={CENTER.y + Math.sin(a) * len * TILT}
                  className={styles.chartLine}
                />
              );
            })}
            {[130, outer].map((d) => (
              <ellipse
                key={d}
                cx={CENTER.x}
                cy={CENTER.y}
                rx={d}
                ry={d * TILT}
                className={styles.farRing}
              />
            ))}
          </g>

          {/* Each planet's orbit around ME, and the line that ties it to ME */}
          <g aria-hidden="true">
            {placed.map((p) => {
              const d = orbitDistance({ x: p.ox, y: p.oy });
              return (
                <ellipse
                  key={`orbit-${p.id}`}
                  cx={CENTER.x}
                  cy={CENTER.y}
                  rx={d}
                  ry={d * TILT}
                  className={styles.orbit}
                  data-active={dragging === p.id || undefined}
                />
              );
            })}
            {placed.map((p) => (
              <line
                key={`tie-${p.id}`}
                x1={CENTER.x}
                y1={CENTER.y}
                x2={p.x}
                y2={p.y}
                className={styles.tie}
                style={{ stroke: p.hue }}
              />
            ))}
          </g>

          {/* Connections the owner drew between themes */}
          <g aria-hidden="true" className="conn">
            {/* A ring on a planet whose own things are connected to each other */}
            {innerThemes.map((id) => {
              const p = id === self.id ? { x: CENTER.x, y: CENTER.y, r: ME_R } : placed.find((x) => x.id === id);
              if (!p) return null;
              return <circle key={`inner-${id}`} cx={p.x} cy={p.y} r={p.r + 16 * k} className={styles.innerRing} />;
            })}
            {links.map(({ a, b }) => {
              const at = (id: string) =>
                id === self.id ? { x: CENTER.x, y: CENTER.y } : placed.find((p) => p.id === id);
              const pa = at(a);
              const pb = at(b);
              if (!pa || !pb) return null;
              // Lines between two planets bow around QUAN rather than running behind it.
              const d =
                a === self.id || b === self.id
                  ? arcPath(pa.x, pa.y, pb.x, pb.y)
                  : arcAround(pa.x, pa.y, pb.x, pb.y, CENTER.x, CENTER.y, ME_R + 30 * k);
              return <path key={`link-${a}-${b}`} d={d} className={styles.link} />;
            })}
          </g>

          {/* QUAN, the centre everything turns around: the owner's own notes */}
          {unnamed ? (
            <g className={`${styles.planet} ${styles.me} ${styles.unnamed}`} aria-hidden="true">
              <g transform={`translate(${CENTER.x} ${CENTER.y})`}>
                <circle r={ME_R * 1.7} className={styles.shine} mask="url(#shine-fade)" />
                <MePlanet r={ME_R} />
                <circle r={ME_R + 10} className={styles.halo} />
              </g>
            </g>
          ) : (
          <a
            href={`/map/${self.id}`}
            className={`${styles.planet} ${styles.me}`}
            data-opening={opening === self.id || undefined}
            style={{ "--hue": "var(--quan)" } as React.CSSProperties}
            aria-label={`${self.name}, you: ${self.description}`}
            onClick={(e) => {
              e.preventDefault();
              open(self.id);
            }}
            onPointerEnter={() => router.prefetch(`/map/${self.id}`)}
            onFocus={() => router.prefetch(`/map/${self.id}`)}
          >
            <g transform={`translate(${CENTER.x} ${CENTER.y})`}>
              <g className={styles.lift}>
                <circle r={ME_R * 1.7} className={styles.shine} mask="url(#shine-fade)" />
                <g className={styles.body}>
                  <MePlanet r={ME_R} />
                </g>
                <circle r={ME_R + 10} className={styles.halo} />
              </g>
              <text y={ME_R + 16 + 18 * k} textAnchor="middle" className={`${styles.meLabel} ${namedNow ? styles.justNamed : ""}`}>
                {self.name.toUpperCase()}
              </text>
            </g>
          </a>
          )}

          {placed.map((p, i) => (
            <a
              key={p.id}
              href={`/map/${p.id}`}
              className={styles.planet}
              data-readonly={readOnly || undefined}
              data-opening={opening === p.id || undefined}
              data-dragging={dragging === p.id || undefined}
              data-arrived={arrivedId === p.id || undefined}
              style={{ "--hue": p.hue, "--i": i } as React.CSSProperties}
              aria-label={`${p.name}: ${p.blurb ? `${p.blurb} ` : ""}${p.description}.${readOnly ? "" : " Arrow keys move it."}`}
              onPointerDown={(e) => onPointerDown(e, p.id)}
              onPointerMove={(e) => onPointerMove(e, p)}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onClick={(e) => onClick(e, p.id)}
              onKeyDown={(e) => onKeyDown(e, p)}
              onPointerEnter={() => router.prefetch(`/map/${p.id}`)}
              onFocus={() => router.prefetch(`/map/${p.id}`)}
            >
              {p.blurb && <title>{`${p.name}: ${p.blurb}`}</title>}
              <g transform={`translate(${p.x} ${p.y})`}>
                <g className={styles.lift}>
                  <circle r={p.r * 1.9} className={styles.shine} mask="url(#shine-fade)" />
                  <circle r={p.r + 10} className={styles.hit} />
                  <g className={styles.body}>
                    <Planet id={p.id} r={p.r} hue={p.hue} haze={false} surface={p.surface} image={p.image} />
                  </g>
                  <circle r={p.r + 9} className={styles.halo} />
                </g>
                <text y={p.oy < 0 ? -(p.r + 14 * k) : p.r + 16 + 18 * k} textAnchor="middle" className={styles.label}>
                  {p.name.toUpperCase()}
                </text>
              </g>
            </a>
          ))}

          {/* Light rings pushed out from the planet being opened */}
          {target && (
            <g transform={`translate(${target.x} ${target.y})`} aria-hidden="true" style={{ "--hue": openingHue } as React.CSSProperties}>
              {[0, 1, 2].map((n) => (
                <circle key={n} r={target.r} className={styles.burst} style={{ "--n": n } as React.CSSProperties} />
              ))}
            </g>
          )}
        </g>
      </svg>
      {target && <div className={styles.flash} style={{ "--hue": openingHue } as React.CSSProperties} aria-hidden="true" />}
    </div>
  );
}
