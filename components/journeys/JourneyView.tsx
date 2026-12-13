"use client";

import { useActionState, useEffect, useLayoutEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { starPath } from "@/components/map/Planet";
import { addJourneyNote, addStep, deleteJourneyNote, removeStep, renameStep, setStepDone } from "@/lib/journeys/actions";
import type { FormState } from "@/lib/today/actions";
import type { Journey, JourneyNote, JourneyStep } from "@/lib/domain/types";
import { GOAL, shorten, skyOf, twoLines } from "./geometry";
import styles from "./journeys.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

const noteDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/**
 * A journey drawn as a constellation lying on its side: now on the left, the
 * goal on the right. Every star has a small + on its left: tap it and the site
 * asks, right there, what has to be true just before that star. Steps that
 * lead to the same star branch out from it. Ticking a step lights its star and
 * the line it sends toward the goal. Lessons learned along the way are kept in
 * a column beside it.
 */
export function JourneyView({ journey, steps, notes }: { journey: Journey; steps: JourneyStep[]; notes: JourneyNote[] }) {
  const [shown, markDone] = useOptimistic(steps, (list, change: { id: string; done: boolean }) =>
    list.map((s) => (s.id === change.id ? { ...s, doneAt: change.done ? (s.doneAt ?? new Date().toISOString()) : null } : s)),
  );
  const [selected, setSelected] = useState<string>(GOAL);
  const [adding, setAdding] = useState<string | null>(steps.length === 0 ? GOAL : null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const lastCount = useRef(steps.length);
  const skyRef = useRef<HTMLDivElement>(null);

  // Start with the goal in view: it sits at the right-hand end.
  useLayoutEffect(() => {
    const el = skyRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  // A step just added becomes the selected star.
  useEffect(() => {
    if (steps.length > lastCount.current) {
      const newest = [...steps].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      if (newest) setSelected(newest.id);
    }
    lastCount.current = steps.length;
  }, [steps]);

  // The selected step was removed: fall back to the goal.
  useEffect(() => {
    if (selected !== GOAL && !steps.some((s) => s.id === selected)) setSelected(GOAL);
  }, [steps, selected]);

  const sky = skyOf(shown);
  const byId = new Map(shown.map((s) => [s.id, s]));
  const current = selected === GOAL ? null : (byId.get(selected) ?? null);
  const isDone = (id: string) => byId.get(id)?.doneAt != null;
  const titleOf = (id: string) => (id === GOAL ? journey.title : (byId.get(id)?.title ?? ""));

  const toggle = (step: JourneyStep, done: boolean) => {
    setError(null);
    startTransition(async () => {
      markDone({ id: step.id, done });
      const err = await setStepDone(journey.id, step.id, done);
      if (err) setError(err);
    });
  };

  const press = (e: React.KeyboardEvent, run: () => void) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      run();
    }
  };

  const addingAt = adding ? sky.byId.get(adding) : null;
  const closeAsk = () => setAdding(null);

  return (
    <div className={styles.layout}>
      <div className={styles.main}>
        <div className={styles.sky} ref={skyRef}>
          {/* Extra room below while asking, so the question never hides under the edge. */}
          <div className={styles.canvas} style={{ width: sky.width, height: sky.height + (adding ? 170 : 0) }}>
            <svg width={sky.width} height={sky.height} viewBox={`0 0 ${sky.width} ${sky.height}`} role="group" aria-label={`Constellation toward ${journey.title}`}>
              {sky.stars.map((s) => {
                const to = s.to ? sky.byId.get(s.to) : null;
                if (!to) return null;
                // A gentle bend, so branches read as branches rather than a ruled line.
                const mx = (s.x + to.x) / 2;
                const d = `M${s.x} ${s.y} C${mx} ${s.y} ${mx} ${to.y} ${to.x} ${to.y}`;
                return <path key={`l-${s.id}`} d={d} className={isDone(s.id) ? styles.lineLit : styles.line} />;
              })}
              {sky.stars.map((s) => {
                const goal = s.id === GOAL;
                const title = titleOf(s.id);
                const lit = goal || isDone(s.id);
                const lines = twoLines(title, goal ? 24 : 22);
                // The + sits up and to the left: before the star, clear of the lines that arrive from the left.
                const off = goal ? 30 : 24;
                const px = s.x - off;
                const py = s.y - off;
                return (
                  <g key={s.id}>
                    <g
                      className={styles.starButton}
                      role="button"
                      tabIndex={0}
                      aria-pressed={selected === s.id}
                      aria-label={goal ? `Goal: ${title}` : `${title}${lit ? ", done" : ""}`}
                      onClick={() => setSelected(s.id)}
                      onKeyDown={(e) => press(e, () => setSelected(s.id))}
                    >
                      <circle cx={s.x} cy={s.y} r={26} className={styles.hit} />
                      {selected === s.id && <circle cx={s.x} cy={s.y} r={goal ? 28 : 21} className={styles.selected} />}
                      <path d={starPath(s.x, s.y, goal ? 18 : 12)} className={goal ? styles.goalStar : lit ? styles.starLit : styles.star} />
                      <text x={s.x} y={s.y + (goal ? 40 : 34)} textAnchor="middle" className={goal ? styles.goalLabel : styles.label}>
                        {lines.map((line, i) => (
                          <tspan key={i} x={s.x} dy={i === 0 ? 0 : 16}>
                            {goal ? line.toUpperCase() : line}
                          </tspan>
                        ))}
                      </text>
                    </g>
                    <g
                      className={styles.plus}
                      role="button"
                      tabIndex={0}
                      aria-label={`Add a step before ${title}`}
                      onClick={() => setAdding(s.id)}
                      onKeyDown={(e) => press(e, () => setAdding(s.id))}
                    >
                      <circle cx={px} cy={py} r={12} />
                      <path d={`M${px - 4.5} ${py} h9 M${px} ${py - 4.5} v9`} />
                    </g>
                  </g>
                );
              })}
            </svg>
            {addingAt && adding && (
              <AskBefore
                key={adding}
                journeyId={journey.id}
                leadsTo={adding === GOAL ? "" : adding}
                question={adding === GOAL ? "What has to be true just before you arrive?" : "What has to be true just before this?"}
                about={adding === GOAL ? null : titleOf(adding)}
                style={{
                  left: Math.max(8, Math.min(addingAt.x - 150, sky.width - 300)),
                  top: addingAt.y + 30,
                }}
                onDone={closeAsk}
                onCancel={closeAsk}
              />
            )}
          </div>
        </div>
        <p className={styles.hint}>
          {shown.length === 0
            ? "Start from the goal: what comes just before it? Then keep asking, step by step, back to now."
            : "Tap + beside any star to add what comes just before it. Several steps can lead to one star."}
        </p>

        <section className={styles.panel} aria-live="polite">
          {current ? (
            <>
              <label className={styles.doneRow}>
                <input type="checkbox" checked={current.doneAt != null} onChange={(e) => toggle(current, e.target.checked)} />
                <span className={styles.stepTitle}>{current.title}</span>
              </label>
              <p className={styles.leadsTo}>Leads to {current.leadsTo ? titleOf(current.leadsTo) : `the goal: ${journey.title}`}</p>
              <div className={styles.actions}>
                <button type="button" className="btn" onClick={() => setAdding(current.id)}>
                  Add a step before this
                </button>
                <EditStep key={`edit-${current.id}`} journeyId={journey.id} step={current} onRemoved={() => setSelected(current.leadsTo ?? GOAL)} />
              </div>
            </>
          ) : (
            shown.length > 0 && (
              <div className={styles.actions}>
                <button type="button" className="btn" onClick={() => setAdding(GOAL)}>
                  Add another way to the goal
                </button>
              </div>
            )
          )}
          {error && (
            <p className={`${styles.status} ${styles.error}`} role="alert">
              {error}
            </p>
          )}
        </section>

        {shown.length > 0 && (
          <section className={styles.outline} aria-labelledby="every-step">
            <h2 id="every-step" className={styles.h2}>
              Every step
            </h2>
            <Outline steps={shown} parent={null} selected={selected} onSelect={setSelected} onToggle={toggle} />
          </section>
        )}
      </div>

      <Lessons journeyId={journey.id} notes={notes} step={current} titleOf={titleOf} />
    </div>
  );
}

/** The lessons column: what was learned on the way, newest first. */
function Lessons({
  journeyId,
  notes,
  step,
  titleOf,
}: {
  journeyId: string;
  notes: JourneyNote[];
  step: JourneyStep | null;
  titleOf: (id: string) => string;
}) {
  const [state, action, pending] = useActionState(addJourneyNote, initial);
  const [about, setAbout] = useState(true);
  const [onlyThis, setOnlyThis] = useState(false);
  const [removing, startRemove] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state.stamp, state.ok]);

  const list = onlyThis && step ? notes.filter((n) => n.stepId === step.id) : notes;

  return (
    <aside className={styles.lessons} aria-labelledby="lessons-heading">
      <h2 id="lessons-heading" className={styles.h2}>
        Lessons along the way
      </h2>
      <form ref={formRef} action={action} className={styles.ask}>
        <label htmlFor="lesson-body" className={styles.lessonQuestion}>
          What have you learned on the way?
        </label>
        <input type="hidden" name="journeyId" value={journeyId} />
        <input type="hidden" name="stepId" value={step && about ? step.id : ""} />
        <textarea id="lesson-body" name="body" rows={3} required maxLength={4000} />
        {step && (
          <label className={styles.checkRow}>
            <input type="checkbox" checked={about} onChange={(e) => setAbout(e.target.checked)} />
            <span>About &ldquo;{shorten(step.title, 40)}&rdquo;</span>
          </label>
        )}
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Keeping…" : "Keep this lesson"}
        </button>
        {(state.error || error) && (
          <p className={`${styles.status} ${styles.error}`} role="alert">
            {state.error ?? error}
          </p>
        )}
      </form>

      {step && notes.some((n) => n.stepId === step.id) && (
        <label className={styles.checkRow}>
          <input type="checkbox" checked={onlyThis} onChange={(e) => setOnlyThis(e.target.checked)} />
          <span>Only lessons about this step</span>
        </label>
      )}

      {list.length === 0 ? (
        <p className={styles.hint}>Nothing kept yet. What the way teaches you lands here.</p>
      ) : (
        <ul className={styles.lessonList}>
          {list.map((n) => (
            <li key={n.id} className={styles.lesson}>
              <p className={styles.lessonMeta}>
                {noteDate(n.createdAt)}
                {n.stepId && <> · {shorten(titleOf(n.stepId), 32)}</>}
              </p>
              <p className={styles.lessonBody}>{n.body}</p>
              <button
                type="button"
                className={styles.textButton}
                disabled={removing}
                onClick={() =>
                  startRemove(async () => {
                    const err = await deleteJourneyNote(journeyId, n.id);
                    setError(err);
                  })
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

/** The same tree as text, from the goal backwards, with a tick for each step. */
function Outline({
  steps,
  parent,
  selected,
  onSelect,
  onToggle,
}: {
  steps: JourneyStep[];
  parent: string | null;
  selected: string;
  onSelect: (id: string) => void;
  onToggle: (s: JourneyStep, done: boolean) => void;
}) {
  const ids = new Set(steps.map((s) => s.id));
  const here = steps.filter((s) => (parent === null ? !s.leadsTo || !ids.has(s.leadsTo) : s.leadsTo === parent));
  if (here.length === 0) return null;
  return (
    <ul className={styles.tree}>
      {here.map((s) => (
        <li key={s.id}>
          <div className={styles.treeRow} data-selected={selected === s.id || undefined}>
            <input type="checkbox" checked={s.doneAt != null} onChange={(e) => onToggle(s, e.target.checked)} aria-label={`${s.title} done`} />
            <button type="button" className={styles.treeTitle} onClick={() => onSelect(s.id)}>
              {s.title}
            </button>
          </div>
          <Outline steps={steps} parent={s.id} selected={selected} onSelect={onSelect} onToggle={onToggle} />
        </li>
      ))}
    </ul>
  );
}

function AskBefore({
  journeyId,
  leadsTo,
  question,
  about,
  style,
  onDone,
  onCancel,
}: {
  journeyId: string;
  leadsTo: string;
  question: string;
  about: string | null;
  style: React.CSSProperties;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [state, action, pending] = useActionState(addStep, initial);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (state.ok) done.current();
  }, [state.stamp, state.ok]);
  const fieldId = `step-${leadsTo || "goal"}`;
  return (
    <form
      action={action}
      className={styles.popover}
      style={style}
      onKeyDown={(e) => {
        if (e.key === "Escape") onCancel();
      }}
    >
      <label htmlFor={fieldId} className={styles.popQuestion}>
        {question}
      </label>
      {about && <p className={styles.popAbout}>{shorten(about, 48)}</p>}
      <input type="hidden" name="journeyId" value={journeyId} />
      <input type="hidden" name="leadsTo" value={leadsTo} />
      <input id={fieldId} name="title" required maxLength={200} autoComplete="off" autoFocus />
      <div className={styles.popActions}>
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Adding…" : "Add step"}
        </button>
      </div>
      {state.error && (
        <p className={`${styles.status} ${styles.error}`} role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}

function EditStep({ journeyId, step, onRemoved }: { journeyId: string; step: JourneyStep; onRemoved: () => void }) {
  const [state, action, pending] = useActionState(renameStep, initial);
  const [removing, startRemove] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <details className={styles.edit}>
      <summary className="btn btn-quiet">Edit or remove</summary>
      <form action={action} className={styles.inline}>
        <input type="hidden" name="journeyId" value={journeyId} />
        <input type="hidden" name="stepId" value={step.id} />
        <label htmlFor={`rename-${step.id}`} className="sr-only">
          Step
        </label>
        <input id={`rename-${step.id}`} name="title" defaultValue={step.title} required maxLength={200} autoComplete="off" />
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
      </form>
      {(state.error || error) && (
        <p className={`${styles.status} ${styles.error}`} role="alert">
          {state.error ?? error}
        </p>
      )}
      <p className={styles.removeRow}>
        <button
          type="button"
          className="btn btn-quiet"
          disabled={removing}
          onClick={() =>
            startRemove(async () => {
              const err = await removeStep(journeyId, step.id);
              if (err) setError(err);
              else onRemoved();
            })
          }
        >
          {removing ? "Removing…" : "Remove this step"}
        </button>
        <span className={styles.hint}>The steps before it will lead where it led.</span>
      </p>
    </details>
  );
}
