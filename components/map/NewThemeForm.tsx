"use client";

import { useActionState } from "react";
import { createTheme } from "@/lib/library/actions";
import type { FormState } from "@/lib/today/actions";
import styles from "../forms.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

export function NewThemeForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const [state, action, pending] = useActionState(createTheme, initial);
  return (
    <form action={action} className={styles.inline}>
      <label htmlFor="theme-name" className="sr-only">
        Theme name
      </label>
      <input
        id="theme-name"
        name="name"
        type="text"
        required
        maxLength={60}
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder="Philosophy, Day trading, Logistics…"
        aria-describedby={state.error ? "theme-error" : undefined}
      />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Creating…" : "Create theme"}
      </button>
      {state.error && (
        <p id="theme-error" className={`${styles.status} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
