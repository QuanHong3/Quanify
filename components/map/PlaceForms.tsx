"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { connect, moveDocTo, moveFolder } from "@/lib/library/actions";
import type { FormState } from "@/lib/today/actions";
import forms from "../forms.module.css";
import styles from "./PlaceForms.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

/** One choice in a picker, grouped under its theme. */
export interface Choice {
  value: string;
  label: string;
  group: string;
}

function Options({ choices }: { choices: Choice[] }) {
  const groups: { name: string; items: Choice[] }[] = [];
  for (const c of choices) {
    const last = groups[groups.length - 1];
    if (last && last.name === c.group) last.items.push(c);
    else groups.push({ name: c.group, items: [c] });
  }
  return (
    <>
      {groups.map((g) => (
        <optgroup key={g.name} label={g.name}>
          {g.items.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}

/** Move a folder somewhere else, like moving a folder on a computer, or turn it into a theme. */
export function MoveFolderForm({ id, name, choices }: { id: string; name: string; choices: Choice[] }) {
  const [state, action, pending] = useActionState(moveFolder, initial);
  const selectId = useId();
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="id" value={id} />
      <label htmlFor={selectId} className={styles.label}>
        Move &ldquo;{name}&rdquo; to
      </label>
      <select id={selectId} name="to" required defaultValue="">
        <option value="" disabled>
          Choose a place…
        </option>
        <option value="new-theme">A new theme called &ldquo;{name}&rdquo;</option>
        <Options choices={choices} />
      </select>
      <p className={forms.hint}>Everything inside the folder moves with it.</p>
      <div className={forms.row}>
        <p className={`${forms.status} ${forms.error}`} role="status">
          {state.error ?? ""}
        </p>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Moving…" : "Move"}
        </button>
      </div>
    </form>
  );
}

/** Move a file into another folder, or to the top of a theme. */
export function MoveDocForm({ id, title, choices }: { id: string; title: string; choices: Choice[] }) {
  const [state, action, pending] = useActionState(moveDocTo, initial);
  const selectId = useId();
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="id" value={id} />
      <label htmlFor={selectId} className={styles.label}>
        Move &ldquo;{title}&rdquo; to
      </label>
      <div className={styles.inline}>
        <select id={selectId} name="to" required defaultValue="">
          <option value="" disabled>
            Choose a place…
          </option>
          <Options choices={choices} />
        </select>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Moving…" : "Move"}
        </button>
      </div>
      <p className={`${forms.status} ${state.error ? forms.error : forms.saved}`} role="status">
        {state.error ?? (state.ok ? "Moved." : "")}
      </p>
    </form>
  );
}

/** Pick anything in the Library and draw a line to it. */
export function ConnectForm({ from, choices }: { from: string; choices: Choice[] }) {
  const [state, action, pending] = useActionState(connect, initial);
  const selectId = useId();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state.ok, state.stamp]);
  if (choices.length === 0) return <p className={forms.hint}>Nothing else to connect to yet.</p>;
  return (
    <form ref={ref} action={action} className={styles.form}>
      <input type="hidden" name="from" value={from} />
      <label htmlFor={selectId} className={styles.label}>
        Connect to
      </label>
      <div className={styles.inline}>
        <select id={selectId} name="to" required defaultValue="">
          <option value="" disabled>
            Choose a theme, folder or file…
          </option>
          <Options choices={choices} />
        </select>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Connecting…" : "Connect"}
        </button>
      </div>
      {state.error && (
        <p className={`${forms.status} ${forms.error}`} role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
