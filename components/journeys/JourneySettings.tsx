"use client";

import { useActionState } from "react";
import { deleteJourney, renameJourney } from "@/lib/journeys/actions";
import type { FormState } from "@/lib/today/actions";
import type { Journey } from "@/lib/domain/types";
import styles from "./journeys.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

/** Renaming the goal, or letting the whole journey go. */
export function JourneySettings({ journey }: { journey: Journey }) {
  const [renamed, rename, renaming] = useActionState(renameJourney, initial);
  const [deleted, remove, removing] = useActionState(deleteJourney, initial);
  return (
    <details className={styles.edit}>
      <summary className="btn btn-quiet">Change the goal</summary>
      <form action={rename} className={styles.inline}>
        <input type="hidden" name="journeyId" value={journey.id} />
        <label htmlFor="goal-title" className="sr-only">
          Goal
        </label>
        <input id="goal-title" name="title" defaultValue={journey.title} required maxLength={120} autoComplete="off" />
        <button type="submit" className="btn" disabled={renaming}>
          {renaming ? "Saving…" : "Save"}
        </button>
      </form>
      {renamed.error && (
        <p className={`${styles.status} ${styles.error}`} role="alert">
          {renamed.error}
        </p>
      )}
      <form action={remove} className={styles.removeRow}>
        <input type="hidden" name="journeyId" value={journey.id} />
        <label className={styles.doneRow}>
          <input type="checkbox" name="confirm" />
          <span className={styles.hint}>Delete this journey and all its steps</span>
        </label>
        <button type="submit" className="btn btn-quiet" disabled={removing}>
          {removing ? "Deleting…" : "Delete journey"}
        </button>
      </form>
      {deleted.error && (
        <p className={`${styles.status} ${styles.error}`} role="alert">
          {deleted.error}
        </p>
      )}
    </details>
  );
}
