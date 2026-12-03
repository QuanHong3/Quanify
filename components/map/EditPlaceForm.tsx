"use client";

import { useActionState, useId } from "react";
import { editFolder, editTheme } from "@/lib/library/actions";
import type { FormState } from "@/lib/today/actions";
import forms from "../forms.module.css";
import styles from "./EditPlaceForm.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };
/** Same limit as the server action. */
const DESCRIPTION_MAX = 280;

/**
 * Rename a theme or folder and write a short description of it.
 * The self theme (QUAN) keeps its name, so only its description shows.
 */
export function EditPlaceForm({
  kind,
  id,
  name,
  description,
  nameLocked = false,
}: {
  kind: "theme" | "folder";
  id: string;
  name: string;
  description: string | null;
  nameLocked?: boolean;
}) {
  const [state, action, pending] = useActionState(kind === "theme" ? editTheme : editFolder, initial);
  const uid = useId();
  const nameId = `${uid}-name`;
  const descId = `${uid}-desc`;
  const hintId = `${uid}-hint`;
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="id" value={id} />
      {!nameLocked && (
        <div className={styles.field}>
          <label htmlFor={nameId} className={styles.label}>
            Name
          </label>
          <input
            id={nameId}
            name="name"
            type="text"
            required
            maxLength={kind === "theme" ? 60 : 80}
            autoComplete="off"
            defaultValue={name}
          />
        </div>
      )}
      <div className={styles.field}>
        <label htmlFor={descId} className={styles.label}>
          Short description
        </label>
        <textarea
          id={descId}
          name="description"
          rows={3}
          maxLength={DESCRIPTION_MAX}
          defaultValue={description ?? ""}
          placeholder={kind === "theme" ? "What this theme is about, in a line or two" : "What this folder holds, in a line or two"}
          aria-describedby={hintId}
        />
        <p id={hintId} className={forms.hint}>
          Visitors can read the name and this description.
        </p>
      </div>
      <div className={forms.row}>
        <p className={`${forms.status} ${state.error ? forms.error : forms.saved}`} role="status">
          {state.error ?? (state.ok ? "Saved." : "")}
        </p>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
