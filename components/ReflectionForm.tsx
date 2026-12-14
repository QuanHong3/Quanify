"use client";

import { useActionState, useRef, useState } from "react";
import { saveReflection, type FormState } from "@/lib/today/actions";
import styles from "./forms.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

/** The evening question, closing the day's page. Kept when you click away. */
export function ReflectionForm({ reflection }: { reflection: string | null }) {
  const [state, action, pending] = useActionState(saveReflection, initial);
  const kept = useRef(reflection ?? "");
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={formRef}
      action={(data) => {
        kept.current = String(data.get("reflection") ?? "");
        setDirty(false);
        action(data);
      }}
      className={styles.form}
    >
      <label htmlFor="reflection" className={styles.question}>
        What did today show you?
      </label>
      <textarea
        id="reflection"
        name="reflection"
        defaultValue={reflection ?? ""}
        maxLength={4000}
        rows={3}
        placeholder="Before you close the day."
        style={{ minHeight: "5em" }}
        onChange={(e) => setDirty(e.target.value !== kept.current)}
        onBlur={(e) => {
          if (e.target.value !== kept.current) formRef.current?.requestSubmit();
        }}
      />
      <div className={styles.row}>
        <p className={`${styles.status} ${state.error ? styles.error : styles.saved}`} role="status">
          {state.error ?? (pending ? "Keeping…" : dirty ? "Kept when you click away." : state.ok ? "Kept with today." : "")}
        </p>
        {dirty && (
          <button type="submit" className="btn btn-quiet" disabled={pending}>
            Keep
          </button>
        )}
      </div>
    </form>
  );
}
