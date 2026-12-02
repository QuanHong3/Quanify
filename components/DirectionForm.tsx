"use client";

import { useActionState } from "react";
import { saveDirection, type FormState } from "@/lib/today/actions";
import styles from "./forms.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

export function DirectionForm({ direction }: { direction: string | null }) {
  const [state, action, pending] = useActionState(saveDirection, initial);

  return (
    <form action={action} className={styles.form}>
      <label htmlFor="direction" className={styles.question}>
        Where will you move today?
      </label>
      <textarea
        id="direction"
        name="direction"
        defaultValue={direction ?? ""}
        maxLength={280}
        rows={2}
        placeholder="A direction, in your own words."
        style={{ minHeight: "4.5em" }}
      />
      <div className={styles.row}>
        <p className={`${styles.status} ${state.error ? styles.error : styles.saved}`} role="status">
          {state.error ?? (state.ok && !pending ? "Kept for today." : "")}
        </p>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Keeping…" : direction ? "Update direction" : "Keep direction"}
        </button>
      </div>
    </form>
  );
}
