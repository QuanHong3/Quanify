"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { moveTheme } from "@/lib/library/actions";
import {
  CENTER,
  ME_R,
  STAGE,
  TILT,
  clampToStage,
  orbitDistance,
} from "@/lib/map/layout";
import { MePlanet, Planet, PlanetDefs } from "./Planet";
import styles from "./SolarMap.module.css";

export interface MapPlanet {
  id: string;
  name: string;
  hue: string;
  r: number;
  x: number;
  y: number;
  /** Spoken description: what the theme holds. */
  description: string;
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
  return Array.from({ length: 170 }, (_, i) => ({
    x: next() * STAGE.width,
    y: next() * STAGE.height,
    r: next() < 0.88 ? 0.5 + next() * 0.7 : 1.3 + next() * 0.7,
    o: 0.25 + next() * 0.6,
    twinkle: i % 9 === 0,
  }));
})();

/** Straight chart lines through ME, like the grid of a navigation chart. */
const CHART_ANGLES = [0, 28, 62, 90, 118, 152];

const OPEN_MS = 950;
const DRAG_THRESHOLD = 6;

export function SolarMap({ planets }: { planets: MapPlanet[] }) {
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

  // On a narrow screen the chart is wider than the view: start centred on ME.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollWidth > el.clientWidth)
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  const placed = useMemo(
    () =>
      planets.map((p) => {
        const pos = positions.get(p.id) ?? { x: p.x, y: p.y };
        return { ...p, ...clampToStage(pos.x, pos.y, p.r) };
      }),
    [planets, positions],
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
    if (e.button !== 0 || opening) return;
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
    const next = clampToStage(pt.x, pt.y, planet.r);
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
    const step = e.shiftKey ? 40 : 10;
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
    const next = clampToStage(cur.x + move[0], cur.y + move[1], planet.r);
    setPositions((old) => new Map(old).set(planet.id, next));
    if (keySave.current) clearTimeout(keySave.current);
    keySave.current = setTimeout(() => save(planet.id, next.x, next.y), 500);
  };

  const target = opening ? placed.find((p) => p.id === opening) : null;
  // Same transform shape at rest and when opening, so the zoom glides straight to the planet.
  const camera = {
    transform: target
      ? `translate(${CENTER.x}px, ${CENTER.y}px) scale(${Math.max(4, 260 / target.r)}) translate(${-target.x}px, ${-target.y}px)`
      : `translate(${CENTER.x}px, ${CENTER.y}px) scale(1) translate(${-CENTER.x}px, ${-CENTER.y}px)`,
  };

  return (
    <div ref={scrollRef} className={styles.scroller}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        className={`${styles.svg} ${opening ? styles.isOpening : ""} ${dragging ? styles.isDragging : ""}`}
        role="group"
        aria-label="Your themes as planets around Quan"
      >
        <PlanetDefs />
        <defs>
          <filter id="nebula" x="0" y="0" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.0022 0.0034"
              numOctaves={5}
              seed={11}
              result="n"
            />
            <feColorMatrix
              in="n"
              type="matrix"
              values="0 0 0 0 0.16  0 0 0 0 0.34  0 0 0 0 0.4  0 0 1.25 0 -0.5"
            />
          </filter>
          <radialGradient id="edge-fade-g" cx="50%" cy="50%" r="50%">
            <stop offset="0.55" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="edge-fade" maskUnits="userSpaceOnUse" x="0" y="0" width={STAGE.width} height={STAGE.height}>
            <rect width={STAGE.width} height={STAGE.height} fill="url(#edge-fade-g)" />
          </mask>
          <radialGradient id="core-light" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#4aa8d8" stopOpacity="0.2" />
            <stop offset="1" stopColor="#4aa8d8" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g className={styles.camera} style={camera}>
          {/* Deep background: nebula, stars, chart lines */}
          <g className={styles.backdrop} aria-hidden="true" mask="url(#edge-fade)">
            <rect
              width={STAGE.width}
              height={STAGE.height}
              filter="url(#nebula)"
              opacity="0.9"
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
                cx={s.x}
                cy={s.y}
                r={s.r}
                className={s.twinkle ? styles.twinkle : styles.star}
                style={
                  {
                    opacity: s.o,
                    "--d": `${(i % 7) * 0.6}s`,
                  } as React.CSSProperties
                }
              />
            ))}
            {CHART_ANGLES.map((deg) => {
              const a = (deg * Math.PI) / 180;
              const len = 900;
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
            {[130, 560].map((d) => (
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
              const d = orbitDistance(p.x, p.y);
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

          {/* QUAN, the centre everything turns around */}
          <g
            transform={`translate(${CENTER.x} ${CENTER.y})`}
            className={styles.me}
          >
            <MePlanet r={ME_R} cloudsClassName={styles.clouds} />
            <text y={ME_R + 34} textAnchor="middle" className={styles.meLabel}>
              QUAN
            </text>
          </g>

          {placed.map((p, i) => (
            <a
              key={p.id}
              href={`/map/${p.id}`}
              className={styles.planet}
              data-opening={opening === p.id || undefined}
              data-dragging={dragging === p.id || undefined}
              style={{ "--hue": p.hue, "--i": i } as React.CSSProperties}
              aria-label={`${p.name}: ${p.description}. Arrow keys move it.`}
              onPointerDown={(e) => onPointerDown(e, p.id)}
              onPointerMove={(e) => onPointerMove(e, p)}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onClick={(e) => onClick(e, p.id)}
              onKeyDown={(e) => onKeyDown(e, p)}
              onPointerEnter={() => router.prefetch(`/map/${p.id}`)}
              onFocus={() => router.prefetch(`/map/${p.id}`)}
            >
              <g transform={`translate(${p.x} ${p.y})`}>
                <g className={styles.lift}>
                  <circle r={p.r * 1.9} className={styles.shine} />
                  <circle r={p.r + 10} className={styles.hit} />
                  <g className={styles.body}>
                    <Planet id={p.id} r={p.r} hue={p.hue} haze={false} />
                  </g>
                  <circle r={p.r + 9} className={styles.halo} />
                </g>
                <text y={p.r + 34} textAnchor="middle" className={styles.label}>
                  {p.name.toUpperCase()}
                </text>
              </g>
            </a>
          ))}
        </g>
      </svg>
    </div>
  );
}
