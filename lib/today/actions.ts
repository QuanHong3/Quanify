"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isOwner } from "@/lib/auth/owner";
import { getRepository } from "@/lib/data/space";
import { todayKey } from "@/lib/domain/day";

export interface FormState {
  ok: boolean;
  error: string | null;
  /** Changes on every success so the form can reset itself. */
  stamp: number;
}

const noteSchema = z.object({
  body: z.string().trim().min(1, "Write something first.").max(4000, "Keep a note under 4,000 characters."),
  themeId: z.string().trim().optional(),
  newTheme: z.string().trim().max(60, "Keep the theme name under 60 characters.").optional(),
});

const directionSchema = z.string().trim().max(280, "Keep today's direction under 280 characters.");

const reflectionSchema = z.string().trim().max(4000, "Keep the reflection under 4,000 characters.");

export async function saveReflection(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = reflectionSchema.safeParse(formData.get("reflection") ?? "");
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  try {
    await (await getRepository()).setReflection(todayKey(), parsed.data || null);
  } catch {
    return fail("The reflection couldn't be saved. Try again.");
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null, stamp: Date.now() };
}

const annotationSchema = z.object({
  noteId: z.string().min(1),
  body: z.string().trim().min(1, "Write something first.").max(4000),
});

function fail(message: string): FormState {
  return { ok: false, error: message, stamp: Date.now() };
}

/** All writes go to today. Past days are sealed by construction. */
export async function captureNote(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = noteSchema.safeParse({
    body: formData.get("body") ?? "",
    themeId: formData.get("themeId") || undefined,
    newTheme: formData.get("newTheme") || undefined,
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const { body, themeId, newTheme } = parsed.data;
  const theme = newTheme ? { name: newTheme } : themeId && themeId !== "__new" ? { id: themeId } : null;
  if (!theme) return fail("Pick a theme, or name a new one.");

  try {
    await (await getRepository()).createNote({ day: todayKey(), body, theme });
  } catch {
    return fail("The note couldn't be saved. Try again.");
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null, stamp: Date.now() };
}

export async function saveDirection(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = directionSchema.safeParse(formData.get("direction") ?? "");
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  try {
    await (await getRepository()).setDirection(todayKey(), parsed.data || null);
  } catch {
    return fail("Today's direction couldn't be saved. Try again.");
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null, stamp: Date.now() };
}

/** Annotations can be added to any note, including sealed ones: the note stays, a dated slip is added. */
export async function annotateNote(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = annotationSchema.safeParse({
    noteId: formData.get("noteId") ?? "",
    body: formData.get("body") ?? "",
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  try {
    await (await getRepository()).addAnnotation(parsed.data.noteId, todayKey(), parsed.data.body);
  } catch {
    return fail("The thought couldn't be added. Try again.");
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null, stamp: Date.now() };
}
