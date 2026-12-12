"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { claimSpace, nameCentre, signIn, signUp, type AuthState } from "@/lib/auth/actions";
import styles from "./unlock.module.css";

const initial: AuthState = { error: null };

/**
 * Submit without letting React clear the form afterwards, so a typo in one
 * field doesn't wipe the others.
 */
function keepFields(action: (form: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => action(form));
  };
}

function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p id="auth-error" className={styles.error} role="alert">
      {error}
    </p>
  ) : null;
}

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signIn, initial);
  return (
    <form onSubmit={keepFields(action)} className={styles.form}>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="username" className={styles.label}>
        Username
      </label>
      <input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus />
      <label htmlFor="password" className={styles.label}>
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        aria-describedby={state.error ? "auth-error" : undefined}
      />
      <ErrorLine error={state.error} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Opening…" : "Open my space"}
      </button>
    </form>
  );
}

/** Username, password twice, and an optional email with what leaving it out means. */
function NewAccountFields() {
  return (
    <>
      <label htmlFor="username" className={styles.label}>
        Username
      </label>
      <input
        id="username"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        minLength={3}
        maxLength={30}
        pattern="[A-Za-z0-9_.\-]{3,30}"
        title="3 to 30 letters, numbers, dots, dashes or underscores"
      />
      <label htmlFor="password" className={styles.label}>
        Password <span className={styles.hint}>at least 8 characters</span>
      </label>
      <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
      <label htmlFor="confirm" className={styles.label}>
        Password again
      </label>
      <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={8} />
      <label htmlFor="email" className={styles.label}>
        Email <span className={styles.hint}>optional</span>
      </label>
      <input id="email" name="email" type="email" autoComplete="email" inputMode="email" />
      <div className={styles.warning}>
        <p>
          <strong>Without an email, a forgotten password can&rsquo;t be recovered.</strong> Your space and everything in
          it would be lost for good. Nobody, not even the site&rsquo;s owner, can open it for you.
        </p>
        <label className={styles.check}>
          <input type="checkbox" name="no-email-ok" />
          <span>I understand, if I leave the email empty</span>
        </label>
      </div>
    </>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, initial);
  return (
    <form onSubmit={keepFields(action)} className={styles.form}>
      <NewAccountFields />
      {/* Hidden from people; bots tend to fill it. */}
      <div className={styles.trap} aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <ErrorLine error={state.error} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Creating…" : "Create my space"}
      </button>
    </form>
  );
}

export function ClaimForm() {
  const [state, action, pending] = useActionState(claimSpace, initial);
  return (
    <form onSubmit={keepFields(action)} className={styles.form}>
      <label htmlFor="owner-password" className={styles.label}>
        The password you used until now
      </label>
      <input id="owner-password" name="owner-password" type="password" autoComplete="current-password" required autoFocus />
      <p className={styles.note}>Then choose how you&rsquo;ll sign in from now on.</p>
      <NewAccountFields />
      <ErrorLine error={state.error} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Claiming…" : "Claim my space"}
      </button>
    </form>
  );
}

export function NameCentreForm({ suggestion }: { suggestion: string }) {
  const [state, action, pending] = useActionState(nameCentre, initial);
  return (
    <form onSubmit={keepFields(action)} className={styles.form}>
      <input
        id="name"
        name="name"
        aria-labelledby="page-heading"
        aria-describedby="name-hint"
        defaultValue={suggestion}
        placeholder="Your name, a nickname, anything"
        required
        maxLength={40}
        autoFocus
        autoComplete="off"
      />
      <p id="name-hint" className={styles.note}>
        You can rename it any time.
      </p>
      <ErrorLine error={state.error} />
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Placing it…" : "Place it at the centre"}
      </button>
    </form>
  );
}
