"use client";

import { useActionState, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { starPath } from "@/components/map/Planet";
import { addStep, removeStep, renameStep, setStepDone } from "@/lib/journeys/actions";
import type { FormState } from "@/lib/today/actions";
import type { Journey, JourneyStep } from "@/lib/domain/types";
import { GOAL, shorten, skyOf } from "./geometry";
import styles from "./journeys.module.css";

const initial: FormState = { ok: false, error: null, stamp: 0 };

/**
 * A journey drawn as a constellation converging on its goal. Tap a star to
 * select it; below, the site asks what has to be true just before it, and a
 * step can be ticked when it is done. Done steps and the lines they send
 * toward the goal light up. No percentages: the sky itself shows the way.
 */
export function JourneyView({ journey, steps }: { journey: Journey; steps: JourneyStep[] }) {
  const [shown, markDone] = useOptimistic(steps, (list, change: { id: string; done: boolean }) =>
    list.map((s) => (s.id === change.id ? { ...s, doneAt: change.done ? (s.doneAt ?? new Date().toISOString()) : null } : s)),
  );
  const [selected, setSelected] = useState<string>(GOAL);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const lastCount = useRef(steps.length);

  // A step just added becomes the selected star, so the next question follows it backwards.
  useEffect(() => {
    if (steps.length > lastCount.current) {
      const newest = [...steps].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      if (newest) setSelected(newest.id);
    }
    lastCount.current = steps.length;
  }, [steps]);

  // The selected step was removed elsewhere: fall back to the goal.
  useEffect(() => {
    if (selected !== GOAL && !steps.some((s) => s.id === selected)) setSelected(GOAL);
  }, [steps, selected]);

  const sky = skyOf(shown);
  const byId = new Map(shown.map((s) => [s.id, s]));
  const current = selected === GOAL ? null : (byId.get(selected) ?? null);

  const toggle = (step: JourneyStep, done: boolean) => {
    setError(null);
    startTransition(async () => {
      markDone({ id: step.id, done });
      const err = await setStepDone(journey.id, step.id, done);
      if (err) setError(err);
    });
  };

  const onStarKey = (e: React.KeyboardEvent, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelected(id);
    }
  };

  const isDone = (id: string) => byId.get(id)?.doneAt != null;

  return (
    <div className={styles.view}>
      <div className={styles.sky}>
        <svg
          width={sky.width}
          height={sky.height}
          viewBox={`0 0 ${sky.width} ${sky.height}`}
          role="group"
          aria-label={`Constellation toward ${journey.title}`}
        >
          {sky.stars.map((s) => {
            const to = s.to ? sky.byId.get(s.to) : null;
            if (!to) return null;
            return <line key={`l-${s.id}`} x1={s.x} y1={s.y} x2={to.x} y2={to.y} className={isDone(s.id) ? styles.lineLit : styles.line} />;
          })}
          {sky.stars.map((s) => {
            const step = byId.get(s.id);
            const goal = s.id === GOAL;
            const title = goal ? journey.title : (step?.title ?? "");
            const lit = goal || isDone(s.id);
            return (
              <g
                key={s.id}
                className={styles.starButton}
                role="button"
                tabIndex={0}
                aria-pressed={selected === s.id}
                aria-label={goal ? `Goal: ${title}` : `${title}${lit ? ", done" : ""}`}
                onClick={() => setSelected(s.id)}
                onKeyDown={(e) => onStarKey(e, s.id)}
              >
                <circle cx={s.x} cy={s.y} r={30} className={styles.hit} />
                {selected === s.id && <circle cx={s.x} cy={s.y} r={goal ? 24 : 17} className={styles.selected} />}
                <path
                  d={starPath(s.x, s.y, goal ? 16 : 9)}
                  className={goal ? styles.goalStar : lit ? styles.starLit : styles.star}
                />
                <text x={s.x} y={goal ? s.y - 28 : s.y + 30} textAnchor="middle" className={goal ? styles.goalLabel : styles.label}>
                  {shorten(goal ? title.toUpperCase() : title, goal ? 26 : 18)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <section className={styles.panel} aria-live="polite">
        {current ? (
          <>
            <label className={styles.doneRow}>
              <input type="checkbox" checked={current.doneAt != null} onChange={(e) => toggle(current, e.target.checked)} />
              <span className={styles.stepTitle}>{current.title}</span>
            </label>
            <AskBefore key={`ask-${current.id}`} journeyId={journey.id} leadsTo={current.id} question="What has to be true just before this?" />
            <EditStep key={`edit-${current.id}`} journeyId={journey.id} step={current} onRemoved={() => setSelected(current.leadsTo ?? GOAL)} />
          </>
        ) : (
          <>
            <AskBefore
              key="ask-goal"
              journeyId={journey.id}
              leadsTo=""
              question={shown.length === 0 ? "What has to be true just before you arrive?" : "What else has to be true just before you arrive?"}
            />
          </>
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
            <input
              type="checkbox"
              checked={s.doneAt != null}
              onChange={(e) => onToggle(s, e.target.checked)}
              aria-label={`${s.title} done`}
            />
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

function AskBefore({ journeyId, leadsTo, question }: { journeyId: string; leadsTo: string; question: string }) {
  const [state, action, pending] = useActionState(addStep, initial);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state.stamp, state.ok]);
  const fieldId = `step-${leadsTo || "goal"}`;
  return (
    <form ref={formRef} action={action} className={styles.ask}>
      <label htmlFor={fieldId} className={styles.question}>
        {question}
      </label>
      <input type="hidden" name="journeyId" value={journeyId} />
      <input type="hidden" name="leadsTo" value={leadsTo} />
      <div className={styles.inline}>
        <input id={fieldId} name="title" required maxLength={200} autoComplete="off" />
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
