import Link from "next/link";
import type { Doc, Folder } from "@/lib/domain/types";
import type { ViewPoint } from "@/lib/library/tree";
import { arcAround, arcPath } from "@/lib/map/arc";
import { ringSlots } from "@/lib/map/layout";
import type { Surface } from "@/lib/domain/types";
import { MePlanet, Planet, PlanetDefs, starPath } from "./Planet";
import styles from "./ThemeSystem.module.css";

interface Props {
  themeId: string;
  centerLabel: string;
  centerKind: "theme" | "folder" | "self";
  hue: string;
  folders: Folder[];
  docs: Doc[];
  /** Notes captured on Today in this theme (root view only). */
  capturedCount: number;
  surface?: Surface | null;
  image?: string | null;
  /** Connections the owner drew, resolved to what is drawn in this view. */
  links?: { a: ViewPoint; b: ViewPoint }[];
  /** Children that hold a connection between two things inside them. */
  inner?: ViewPoint[];
  /** Connections from something in this view to something outside it, drawn to a far marker. */
  portals?: Portal[];
}

export interface Portal {
  from: ViewPoint;
  /** The other end, for the marker's label and link. */
  name: string;
  where: string;
  href: string;
}

/** How far out the markers for things outside the view sit. */
const PORTAL_R = 306;

const SIZE = 640;
const C = SIZE / 2;
const PAD = 140;
const LABEL_LIMIT = 12;

function short(text: string, max = 13): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function labelPlacement(angle: number) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const anchor = Math.abs(cos) < 0.25 ? "middle" : cos > 0 ? "start" : "end";
  const dy = sin < -0.8 ? -6 : sin > 0.8 ? 16 : 5;
  return { anchor, dy } as const;
}

/**
 * One theme (or folder) opened up: the body in the centre, its folders on the
 * inner ring, its files and lessons on the outer ring, captured notes as dust.
 * Every node is a link. Nodes unfold from the centre when the view opens.
 */
export function ThemeSystem({ themeId, centerLabel, centerKind, hue, folders, docs, capturedCount, surface = null, image = null, links = [], inner = [], portals = [] }: Props) {
  const innerR = 150;
  const outerR = folders.length ? 238 : 170;
  const dustR = 285;
  const folderSlots = ringSlots(folders.length, C, C, innerR);
  const docSlots = ringSlots(docs.length, C, C, outerR, folders.length ? Math.PI / Math.max(docs.length, 1) : 0);
  const dust = ringSlots(Math.min(capturedCount, 120), C, C, dustR, 0.07);
  const centerR = centerKind === "folder" ? 48 : 66;
  let i = 0;

  const pointOf = (v: ViewPoint) => {
    if (v.kind === "center") return { x: C, y: C };
    const k = v.kind === "folder" ? folders.findIndex((f) => f.id === v.id) : docs.findIndex((d) => d.id === v.id);
    return k < 0 ? null : (v.kind === "folder" ? folderSlots : docSlots)[k];
  };

  // Each marker sits out beyond its node, in the same direction; several from one node fan out.
  const fan = new Map<string, number>();
  const centerCount = portals.filter((p) => p.from.kind === "center").length;
  const placedPortals = portals.flatMap((p) => {
    const at = pointOf(p.from);
    if (!at) return [];
    const key = p.from.kind === "center" ? "center" : `${p.from.kind}:${p.from.id}`;
    const n = fan.get(key) ?? 0;
    fan.set(key, n + 1);
    const angle =
      p.from.kind === "center"
        ? -Math.PI / 4 + (2 * Math.PI * n) / Math.max(centerCount, 1)
        : Math.atan2(at.y - C, at.x - C) + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.24;
    return [{ ...p, at, angle, x: C + Math.cos(angle) * PORTAL_R, y: C + Math.sin(angle) * PORTAL_R }];
  });

  const unfold = (x: number, y: number) =>
    ({ "--dx": `${C - x}px`, "--dy": `${C - y}px`, "--i": i++ }) as React.CSSProperties;

  return (
    <svg
      viewBox={`${-PAD} ${-20} ${SIZE + PAD * 2} ${SIZE + 40}`}
      className={styles.svg}
      role="group"
      aria-label={`${centerLabel}: ${folders.length} folders, ${docs.length} files`}
    >
      <PlanetDefs />
      <line x1={C} y1={0} x2={C} y2={SIZE} className={styles.grid} />
      <line x1={0} y1={C} x2={SIZE} y2={C} className={styles.grid} />
      {folders.length > 0 && (
        <circle cx={C} cy={C} r={innerR} pathLength={1} className={`${styles.ring} ${styles.draw}`} />
      )}
      {docs.length > 0 && (
        <circle cx={C} cy={C} r={outerR} pathLength={1} className={`${styles.ring} ${styles.draw} ${styles.drawLate}`} />
      )}
      {capturedCount > 0 && <circle cx={C} cy={C} r={dustR} className={styles.grid} />}

      {dust.map((d, k) => (
        <circle key={k} cx={d.x} cy={d.y} r={2.2} style={{ fill: hue, opacity: 0.7 }} aria-hidden="true" />
      ))}

      {/* Connections the owner drew between things in this view */}
      <g aria-hidden="true" className="conn">
        {links.map(({ a, b }, n) => {
          const pa = pointOf(a);
          const pb = pointOf(b);
          if (!pa || !pb) return null;
          // A line to the centre goes straight in; others bow around the centre body.
          const centered = a.kind === "center" || b.kind === "center";
          const d = centered ? arcPath(pa.x, pa.y, pb.x, pb.y, 0.22) : arcAround(pa.x, pa.y, pb.x, pb.y, C, C, centerR + 28);
          return <path key={n} d={d} className={styles.link} />;
        })}
      </g>

      {centerKind === "self" ? (
        <g transform={`translate(${C} ${C})`}>
          <g className={styles.arrive}>
            <MePlanet r={centerR} />
          </g>
        </g>
      ) : centerKind === "theme" ? (
        <g transform={`translate(${C} ${C})`}>
          <g className={styles.arrive}>
            <Planet id={themeId} r={centerR} hue={hue} surface={surface} image={image} />
          </g>
        </g>
      ) : (
        <g aria-hidden="true">
          <circle cx={C} cy={C} r={centerR} className={styles.folderBody} style={{ stroke: hue }} />
          <circle cx={C} cy={C} r={centerR - 10} style={{ fill: hue, opacity: 0.18 }} />
        </g>
      )}


      {folders.map((f, k) => {
        const s = folderSlots[k];
        const { anchor, dy } = labelPlacement(s.angle);
        return (
          <Link key={f.id} href={`/map/${themeId}?folder=${f.id}`} className={styles.node} style={unfold(s.x, s.y)}>
            <line x1={C} y1={C} x2={s.x} y2={s.y} className={styles.spoke} />
            <circle cx={s.x} cy={s.y} r={22} className={styles.hit} />
            <circle cx={s.x} cy={s.y} r={15} className={styles.folderRing} style={{ stroke: hue }} />
            <circle cx={s.x} cy={s.y} r={9} style={{ fill: hue }} />
            {folders.length <= LABEL_LIMIT && (
              <text
                x={s.x + Math.cos(s.angle) * 26}
                y={s.y + Math.sin(s.angle) * 26 + dy}
                textAnchor={anchor}
                className={styles.label}
              >
                {short(f.name).toUpperCase()}
              </text>
            )}
            <title>{`Folder: ${f.name}`}</title>
          </Link>
        );
      })}

      {docs.map((d, k) => {
        const s = docSlots[k];
        const { anchor, dy } = labelPlacement(s.angle);
        return (
          <Link key={d.id} href={`/doc/${d.id}`} className={styles.node} style={unfold(s.x, s.y)}>
            <circle cx={s.x} cy={s.y} r={20} className={styles.hit} />
            {d.kind === "lesson" ? (
              <path d={starPath(s.x, s.y, 13)} className={styles.lesson} style={{ fill: hue }} />
            ) : (
              <rect
                x={s.x - 6.5}
                y={s.y - 6.5}
                width={13}
                height={13}
                transform={`rotate(45 ${s.x} ${s.y})`}
                style={{ fill: hue }}
              />
            )}
            {docs.length <= LABEL_LIMIT && (
              <text
                x={s.x + Math.cos(s.angle) * 22}
                y={s.y + Math.sin(s.angle) * 22 + dy}
                textAnchor={anchor}
                className={styles.label}
              >
                {short(d.title).toUpperCase()}
              </text>
            )}
            <title>{`${d.kind === "lesson" ? "Lesson" : "File"}: ${d.title}`}</title>
          </Link>
        );
      })}

      {/* A ring on a child that holds a connection between two things inside it */}
      <g aria-hidden="true" className="conn">
        {inner.map((v) => {
          const at = pointOf(v);
          if (!at || v.kind === "center") return null;
          return <circle key={`${v.kind}:${v.id}`} cx={at.x} cy={at.y} r={23} className={styles.innerRing} />;
        })}
      </g>

      {/* Connections to things outside this view: a line out to a far marker that opens the other end */}
      <g className="conn">
        {placedPortals.map((p, k) => {
          const { anchor, dy } = labelPlacement(p.angle);
          return (
            <Link key={k} href={p.href} className={styles.portal}>
              <path d={arcPath(p.at.x, p.at.y, p.x, p.y, 0.12)} className={styles.link} />
              <circle cx={p.x} cy={p.y} r={18} className={styles.hit} />
              <circle cx={p.x} cy={p.y} r={9} className={styles.portalRing} />
              <circle cx={p.x} cy={p.y} r={3.5} className={styles.portalDot} />
              <text
                x={p.x + Math.cos(p.angle) * 16}
                y={p.y + Math.sin(p.angle) * 16 + dy}
                textAnchor={anchor}
                className={styles.portalLabel}
              >
                {short(p.name, 16)}
              </text>
              <title>{`Connected to ${p.name}${p.where ? ` (${p.where})` : ""}`}</title>
            </Link>
          );
        })}
      </g>
    </svg>
  );
}
