"use client";

import { useActionState } from "react";
import { unlock, type UnlockState } from "@/lib/auth/actions";
import styles from "./unlock.module.css";

export function UnlockForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<UnlockState, FormData>(unlock, { error: null });
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="password" className={styles.label}>
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        aria-describedby={state.error ? "unlock-error" : undefined}
      />
      {state.error && (
        <p id="unlock-error" className={styles.error} role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Opening…" : "Open my space"}
      </button>
    </form>
  );
}
