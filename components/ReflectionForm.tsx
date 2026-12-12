"use client";

import { useActionState } from "react";
import { saveReflection, type FormState } from "@/lib/today/actions";
import styles from "./forms.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

export function ReflectionForm({ reflection }: { reflection: string | null }) {
  const [state, action, pending] = useActionState(saveReflection, initial);

  return (
    <form action={action} className={styles.form}>
      <label htmlFor="reflection" className={styles.question}>
        What did today show you?
      </label>
      <textarea
        id="reflection"
        name="reflection"
        defaultValue={reflection ?? ""}
        maxLength={4000}
        rows={3}
        placeholder="Looking back on today."
        style={{ minHeight: "6em" }}
      />
      <div className={styles.row}>
        <p className={`${styles.status} ${state.error ? styles.error : styles.saved}`} role="status">
          {state.error ?? (state.ok && !pending ? "Kept with today." : "")}
        </p>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Keeping…" : reflection ? "Update reflection" : "Keep reflection"}
        </button>
      </div>
    </form>
  );
}
