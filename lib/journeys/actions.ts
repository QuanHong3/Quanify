"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isOwner } from "@/lib/auth/owner";
import { getRepository } from "@/lib/data/space";
import type { FormState } from "@/lib/today/actions";

const fail = (error: string): FormState => ({ ok: false, error, stamp: Date.now() });
const done = (): FormState => ({ ok: true, error: null, stamp: Date.now() });
const notOwner = () => fail("Only the owner can change this.");

const goal = z.string().trim().min(1, "Name where you want to arrive first.").max(120, "Keep the goal under 120 characters.");
const stepTitle = z.string().trim().min(1, "Write the step first.").max(200, "Keep a step under 200 characters.");
const id = z.string().uuid();

const refresh = (journeyId?: string) => {
  revalidatePath("/journeys");
  if (journeyId) revalidatePath(`/journeys/${journeyId}`);
};

export async function createJourney(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isOwner())) return notOwner();
  const title = goal.safeParse(form.get("title") ?? "");
  if (!title.success) return fail(title.error.issues[0].message);
  let journeyId: string;
  try {
    journeyId = (await (await getRepository()).createJourney(title.data)).id;
  } catch {
    return fail("The journey couldn't be started. Try again.");
  }
  refresh();
  redirect(`/journeys/${journeyId}`);
}

export async function renameJourney(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isOwner())) return notOwner();
  const jid = id.safeParse(form.get("journeyId"));
  const title = goal.safeParse(form.get("title") ?? "");
  if (!jid.success) return fail("That journey wasn't found.");
  if (!title.success) return fail(title.error.issues[0].message);
  try {
    await (await getRepository()).renameJourney(jid.data, title.data);
  } catch {
    return fail("The goal couldn't be renamed. Try again.");
  }
  refresh(jid.data);
  return done();
}

export async function deleteJourney(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isOwner())) return notOwner();
  const jid = id.safeParse(form.get("journeyId"));
  if (!jid.success) return fail("That journey wasn't found.");
  if (form.get("confirm") !== "on") return fail("Tick the box to confirm.");
  try {
    await (await getRepository()).deleteJourney(jid.data);
  } catch {
    return fail("The journey couldn't be deleted. Try again.");
  }
  refresh();
  redirect("/journeys");
}

/** A new step just before a star: `leadsTo` is a step id, or empty for the goal. */
export async function addStep(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isOwner())) return notOwner();
  const jid = id.safeParse(form.get("journeyId"));
  const raw = String(form.get("leadsTo") ?? "");
  const leadsTo = raw ? id.safeParse(raw) : null;
  const title = stepTitle.safeParse(form.get("title") ?? "");
  if (!jid.success || (leadsTo && !leadsTo.success)) return fail("That star wasn't found.");
  if (!title.success) return fail(title.error.issues[0].message);
  try {
    await (await getRepository()).addStep(jid.data, leadsTo ? leadsTo.data! : null, title.data);
  } catch {
    return fail("The step couldn't be added. Try again.");
  }
  refresh(jid.data);
  return done();
}

export async function renameStep(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isOwner())) return notOwner();
  const sid = id.safeParse(form.get("stepId"));
  const jid = id.safeParse(form.get("journeyId"));
  const title = stepTitle.safeParse(form.get("title") ?? "");
  if (!sid.success || !jid.success) return fail("That step wasn't found.");
  if (!title.success) return fail(title.error.issues[0].message);
  try {
    await (await getRepository()).updateStep(sid.data, { title: title.data });
  } catch {
    return fail("The step couldn't be renamed. Try again.");
  }
  refresh(jid.data);
  return done();
}

/** Called straight from a checkbox; returns an error message, or null. */
export async function setStepDone(journeyId: string, stepId: string, isDone: boolean): Promise<string | null> {
  if (!(await isOwner())) return "Only the owner can change this.";
  if (!id.safeParse(stepId).success || !id.safeParse(journeyId).success) return "That step wasn't found.";
  try {
    await (await getRepository()).updateStep(stepId, { done: isDone });
  } catch {
    return "That couldn't be saved. Try again.";
  }
  refresh(journeyId);
  return null;
}

export async function removeStep(journeyId: string, stepId: string): Promise<string | null> {
  if (!(await isOwner())) return "Only the owner can change this.";
  if (!id.safeParse(stepId).success || !id.safeParse(journeyId).success) return "That step wasn't found.";
  try {
    await (await getRepository()).deleteStep(stepId);
  } catch {
    return "The step couldn't be removed. Try again.";
  }
  refresh(journeyId);
  return null;
}

const noteBody = z.string().trim().min(1, "Write the lesson first.").max(4000, "Keep a note under 4,000 characters.");

export async function addJourneyNote(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await isOwner())) return notOwner();
  const jid = id.safeParse(form.get("journeyId"));
  const raw = String(form.get("stepId") ?? "");
  const sid = raw ? id.safeParse(raw) : null;
  const body = noteBody.safeParse(form.get("body") ?? "");
  if (!jid.success || (sid && !sid.success)) return fail("That journey wasn't found.");
  if (!body.success) return fail(body.error.issues[0].message);
  try {
    await (await getRepository()).addJourneyNote(jid.data, sid ? sid.data! : null, body.data);
  } catch {
    return fail("The note couldn't be kept. Try again.");
  }
  refresh(jid.data);
  return done();
}

export async function deleteJourneyNote(journeyId: string, noteId: string): Promise<string | null> {
  if (!(await isOwner())) return "Only the owner can change this.";
  if (!id.safeParse(noteId).success || !id.safeParse(journeyId).success) return "That note wasn't found.";
  try {
    await (await getRepository()).deleteJourneyNote(noteId);
  } catch {
    return "The note couldn't be removed. Try again.";
  }
  refresh(journeyId);
  return null;
}
