"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { SURFACES, type Surface } from "@/lib/domain/types";
import { setPlanetLook } from "@/lib/library/actions";
import type { FormState } from "@/lib/today/actions";
import forms from "../forms.module.css";
import { Planet, PlanetDefs, autoSurface } from "./Planet";
import styles from "./PlanetLookForm.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };
const SIDE = 384;

const NAMES: Record<Surface, string> = { bands: "Bands", rock: "Rock", storm: "Storm", ice: "Ice" };

/** Crop a picture to a centred square and shrink it, so the planet stays light to load. */
async function toPlanetImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIDE;
  canvas.height = SIDE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  bitmap.close();
  const webp = canvas.toDataURL("image/webp", 0.86);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.86);
}

export function PlanetLookForm({
  themeId,
  hue,
  surface,
  imageUrl,
}: {
  themeId: string;
  hue: string;
  surface: Surface | null;
  imageUrl: string | null;
}) {
  const [state, action, pending] = useActionState(setPlanetLook, initial);
  const [choice, setChoice] = useState<Surface | "auto">(surface ?? "auto");
  // "keep" = leave the saved picture, "remove" = clear it, otherwise a new picture (data URL).
  const [image, setImage] = useState<string>("keep");
  const [reading, setReading] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.ok) setImage("keep");
  }, [state.ok, state.stamp]);

  const shownImage = image === "remove" ? null : image === "keep" ? imageUrl : image;
  const shownSurface = choice === "auto" ? autoSurface(themeId) : choice;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setPickError(null);
    setReading(true);
    try {
      setImage(await toPlanetImage(file));
    } catch {
      setPickError("That file couldn't be read as a picture.");
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const unchanged = image === "keep" && choice === (surface ?? "auto");

  return (
    <form action={action} className={styles.form} style={{ "--hue": hue } as React.CSSProperties}>
      <input type="hidden" name="themeId" value={themeId} />
      <input type="hidden" name="image" value={image} />
      <input type="hidden" name="surface" value={choice} />

      <div className={styles.top}>
        <svg viewBox="-60 -60 120 120" className={styles.preview} aria-hidden="true">
          <PlanetDefs />
          <Planet id={themeId} r={44} hue={hue} surface={shownSurface} image={shownImage} haze={false} />
        </svg>
        <div className={styles.pictureButtons}>
          <label className="btn">
            {shownImage ? "Use another picture" : "Use my own picture"}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </label>
          {shownImage && (
            <button type="button" className="btn btn-quiet" onClick={() => setImage(imageUrl ? "remove" : "keep")}>
              Remove picture
            </button>
          )}
        </div>
      </div>

      <fieldset className={forms.fields} disabled={Boolean(shownImage)}>
        <legend className="caps">Pattern</legend>
        {(["auto", ...SURFACES] as const).map((s) => (
          <label key={s} className={forms.chip}>
            <input type="radio" name="planet-pattern" value={s} checked={choice === s} onChange={() => setChoice(s)} />
            <span>{s === "auto" ? "Its own" : NAMES[s]}</span>
          </label>
        ))}
      </fieldset>
      {shownImage && <p className={forms.hint}>Your picture covers the pattern.</p>}

      <div className={forms.row}>
        <p className={`${forms.status} ${state.error || pickError ? forms.error : forms.saved}`} role="status">
          {pickError ?? state.error ?? (reading ? "Reading the picture…" : state.ok && unchanged ? "The planet is changed." : "")}
        </p>
        <button type="submit" className="btn" disabled={pending || reading || unchanged}>
          {pending ? "Saving…" : "Save the look"}
        </button>
      </div>
    </form>
  );
}
