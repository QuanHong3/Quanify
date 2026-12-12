"use client";

import { useEffect, useState } from "react";

/**
 * A planet surface drawn once, then shown as a picture.
 *
 * SVG noise filters (feTurbulence) are slow: browsers run them again whenever
 * the map moves, zooms, or a planet shines or is dragged, which is what made
 * the map lag on phones. This draws the filtered disc once into a bitmap,
 * caches it by `cacheKey`, and swaps the live filter for that picture. Until
 * the picture is ready (and wherever drawing fails) the live filter is shown,
 * so the planet never flashes blank.
 */

const cache = new Map<string, Promise<string | null>>();

/** Pixels per SVG unit: sharp when the map is zoomed in, without huge bitmaps. */
const SCALE = 3;
const MAX_PX = 640;

function standalone(filter: string, r: number, px: number): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${-r} ${-r} ${r * 2} ${r * 2}">` +
    `<defs>${filter}</defs><circle r="${r}" fill="#000" filter="url(#f)"/></svg>`
  );
}

function bake(cacheKey: string, filter: string, r: number): Promise<string | null> {
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const job = new Promise<string | null>((resolve) => {
    const px = Math.min(MAX_PX, Math.ceil(r * 2 * SCALE));
    const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(standalone(filter, r, px))}`;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = px;
        canvas.height = px;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(svgUrl);
        ctx.drawImage(img, 0, 0, px, px);
        canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : svgUrl), "image/png");
      } catch {
        // Some browsers refuse to read back an SVG drawn on a canvas; the SVG picture still beats a live filter.
        resolve(svgUrl);
      }
    };
    img.onerror = () => resolve(null);
    img.src = svgUrl;
  });
  cache.set(cacheKey, job);
  return job;
}

export function BakedLayer({
  cacheKey,
  filter,
  r,
  opacity,
}: {
  /** Same key = same picture; include everything the filter depends on. */
  cacheKey: string;
  /** A complete <filter id="f" ...> element as markup. */
  filter: string;
  r: number;
  opacity: number;
}) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setSrc(null);
    bake(cacheKey, filter, r).then((url) => {
      if (live && url) setSrc(url);
    });
    return () => {
      live = false;
    };
  }, [cacheKey, filter, r]);

  if (src) {
    return <image href={src} x={-r} y={-r} width={r * 2} height={r * 2} opacity={opacity} />;
  }
  // The live filter, with an id unique to this layer, until the picture is ready.
  const id = `live-${cacheKey.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const markup = filter.replace('id="f"', `id="${id}"`) + `<circle r="${r}" fill="#000" filter="url(#${id})" opacity="${opacity}"/>`;
  return <g dangerouslySetInnerHTML={{ __html: markup }} />;
}
