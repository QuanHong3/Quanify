"use client";

import { useActionState } from "react";
import { createJourney } from "@/lib/journeys/actions";
import type { FormState } from "@/lib/today/actions";
import styles from "./journeys.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

export function NewJourneyForm({ first }: { first: boolean }) {
  const [state, action, pending] = useActionState(createJourney, initial);
  return (
    <form action={action} className={styles.ask}>
      <label id="new-journey" htmlFor="journey-title" className={styles.question}>
        {first ? "Where do you want to arrive?" : "Where else do you want to arrive?"}
      </label>
      <div className={styles.inline}>
        <input id="journey-title" name="title" required maxLength={120} autoComplete="off" />
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Beginning…" : "Begin a journey"}
        </button>
      </div>
      <p className={styles.hint}>Your goal becomes the brightest star. Then you draw the way to it, backwards, one step at a time.</p>
      {state.error && (
        <p className={`${styles.status} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
