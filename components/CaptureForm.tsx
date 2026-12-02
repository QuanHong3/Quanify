"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Field } from "@/lib/domain/types";
import { fieldColor } from "@/lib/domain/format";
import { byTime } from "@/lib/domain/day";
import { captureNote, type FormState } from "@/lib/today/actions";
import styles from "./forms.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };
const NEW = "__new";

export function CaptureForm({ fields, lastFieldId }: { fields: Field[]; lastFieldId: string | null }) {
  const [state, action, pending] = useActionState(captureNote, initial);
  const [choice, setChoice] = useState<string>(lastFieldId ?? (fields.length ? fields[0].id : NEW));
  const formRef = useRef<HTMLFormElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // After a successful capture: clear the text, keep the field, stay ready for the next note.
  useEffect(() => {
    if (state.ok) {
      if (bodyRef.current) bodyRef.current.value = "";
      const nf = formRef.current?.elements.namedItem("newField");
      if (nf instanceof HTMLInputElement) nf.value = "";
      bodyRef.current?.focus();
    }
  }, [state.stamp, state.ok]);

  // A brand-new field becomes a chip after capture; select it.
  useEffect(() => {
    if (state.ok && choice === NEW && fields.length) {
      const newest = [...fields].sort((a, b) => byTime(b.createdAt, a.createdAt))[0];
      setChoice(newest.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields.length]);

  const isNew = choice === NEW || fields.length === 0;

  return (
    <form
      ref={formRef}
      action={action}
      className={styles.form}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) formRef.current?.requestSubmit();
      }}
    >
      <label htmlFor="note-body" className={styles.question}>
        What did you learn?
      </label>
      <textarea id="note-body" name="body" ref={bodyRef} maxLength={4000} required placeholder="Write it down." />

      <fieldset className={styles.fields}>
        <legend className="caps">Field</legend>
        {fields.map((f) => (
          <label key={f.id} className={styles.chip} style={{ "--hue": fieldColor(f.colorIndex) } as React.CSSProperties}>
            <input
              type="radio"
              name="fieldId"
              value={f.id}
              checked={choice === f.id}
              onChange={() => setChoice(f.id)}
            />
            <span>{f.name}</span>
          </label>
        ))}
        <label className={styles.chip}>
          <input type="radio" name="fieldId" value={NEW} checked={isNew} onChange={() => setChoice(NEW)} />
          <span>New field</span>
        </label>
      </fieldset>

      {isNew && (
        <div className={styles.newField}>
          <label htmlFor="new-field" className="sr-only">
            Name of the new field
          </label>
          <input
            id="new-field"
            name="newField"
            type="text"
            maxLength={60}
            required
            placeholder="Name the field, like Philosophy or Day trading"
            autoComplete="off"
          />
        </div>
      )}

      <div className={styles.row}>
        <p className={`${styles.status} ${state.error ? styles.error : styles.saved}`} role="status">
          {state.error ?? (state.ok && !pending ? "Captured. It's in today's orbit." : "")}
        </p>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Capturing…" : "Capture"}
        </button>
      </div>
    </form>
  );
}
