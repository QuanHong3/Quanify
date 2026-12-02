"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getRepository } from "@/lib/data";
import { todayKey } from "@/lib/domain/day";

export interface FormState {
  ok: boolean;
  error: string | null;
  /** Changes on every success so the form can reset itself. */
  stamp: number;
}

const noteSchema = z.object({
  body: z.string().trim().min(1, "Write something first.").max(4000, "Keep a note under 4,000 characters."),
  fieldId: z.string().trim().optional(),
  newField: z.string().trim().max(60, "Keep the field name under 60 characters.").optional(),
});

const directionSchema = z.string().trim().max(280, "Keep today's direction under 280 characters.");

const annotationSchema = z.object({
  noteId: z.string().min(1),
  body: z.string().trim().min(1, "Write something first.").max(4000),
});

function fail(message: string): FormState {
  return { ok: false, error: message, stamp: Date.now() };
}

/** All writes go to today. Past days are sealed by construction. */
export async function captureNote(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = noteSchema.safeParse({
    body: formData.get("body") ?? "",
    fieldId: formData.get("fieldId") || undefined,
    newField: formData.get("newField") || undefined,
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const { body, fieldId, newField } = parsed.data;
  const field = newField ? { name: newField } : fieldId && fieldId !== "__new" ? { id: fieldId } : null;
  if (!field) return fail("Pick a field, or name a new one.");

  try {
    await getRepository().createNote({ day: todayKey(), body, field });
  } catch {
    return fail("The note couldn't be saved. Try again.");
  }
  revalidatePath("/");
  return { ok: true, error: null, stamp: Date.now() };
}

export async function saveDirection(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = directionSchema.safeParse(formData.get("direction") ?? "");
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  try {
    await getRepository().setDirection(todayKey(), parsed.data || null);
  } catch {
    return fail("Today's direction couldn't be saved. Try again.");
  }
  revalidatePath("/");
  return { ok: true, error: null, stamp: Date.now() };
}

/** Annotations can be added to any note, including sealed ones: the note stays, a dated slip is added. */
export async function annotateNote(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = annotationSchema.safeParse({
    noteId: formData.get("noteId") ?? "",
    body: formData.get("body") ?? "",
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  try {
    await getRepository().addAnnotation(parsed.data.noteId, todayKey(), parsed.data.body);
  } catch {
    return fail("The thought couldn't be added. Try again.");
  }
  revalidatePath("/");
  return { ok: true, error: null, stamp: Date.now() };
}
