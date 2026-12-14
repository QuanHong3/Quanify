"use client";

import { useActionState, useRef, useState } from "react";
import { saveDirection, type FormState } from "@/lib/today/actions";
import styles from "./forms.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

/** One line for the day's direction. Kept on Enter or when you click away; no button to find. */
export function DirectionForm({ direction }: { direction: string | null }) {
  const [state, action, pending] = useActionState(saveDirection, initial);
  const kept = useRef(direction ?? "");
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={formRef}
      action={(data) => {
        kept.current = String(data.get("direction") ?? "");
        setDirty(false);
        action(data);
      }}
      className={styles.form}
    >
      <label htmlFor="direction" className={styles.question}>
        Where will you move today?
      </label>
      <input
        id="direction"
        name="direction"
        type="text"
        defaultValue={direction ?? ""}
        maxLength={280}
        autoComplete="off"
        placeholder="A direction, in your own words."
        onChange={(e) => setDirty(e.target.value !== kept.current)}
        onBlur={(e) => {
          if (e.target.value !== kept.current) formRef.current?.requestSubmit();
        }}
      />
      <p className={`${styles.status} ${state.error ? styles.error : styles.saved}`} role="status">
        {state.error ?? (pending ? "Keeping…" : dirty ? "Press Enter to keep it." : state.ok ? "Kept for today." : "")}
      </p>
      <button type="submit" className="sr-only" tabIndex={-1}>
        Keep direction
      </button>
    </form>
  );
}
