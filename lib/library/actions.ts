"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isOwner, requireOwner } from "@/lib/auth/owner";
import { getRepository } from "@/lib/data/space";
import { FolderNotEmptyError, InvalidMoveError, ThemeNameTakenError } from "@/lib/data/repository";
import { loadLibrary, parseRef } from "@/lib/library/everything";
import type { FormState } from "@/lib/today/actions";
import { SURFACES } from "@/lib/domain/types";
import { cleanDocHtml } from "@/lib/domain/sanitize";

function fail(message: string): FormState {
  return { ok: false, error: message, stamp: Date.now() };
}

const id = z.string().trim().min(1);
const optionalId = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null));
const name = (what: string, max: number) =>
  z.string().trim().min(1, `Name the ${what} first.`).max(max, `Keep the ${what} name under ${max} characters.`);

export async function createTheme(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = name("theme", 60).safeParse(formData.get("name") ?? "");
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  let themeId: string;
  try {
    themeId = (await (await getRepository()).createTheme(parsed.data)).id;
  } catch {
    return fail("The theme couldn't be created. Try again.");
  }
  revalidatePath("/", "layout");
  // Back to the map, so the new planet can be seen arriving in its orbit.
  redirect(`/map?arrived=${themeId}`);
}

const folderSchema = z.object({ themeId: id, parentId: optionalId, name: name("folder", 80) });

export async function createFolder(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = folderSchema.safeParse({
    themeId: formData.get("themeId"),
    parentId: formData.get("parentId") ?? undefined,
    name: formData.get("name") ?? "",
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { themeId, parentId } = parsed.data;
  let folderId: string;
  try {
    folderId = (await (await getRepository()).createFolder(themeId, parentId, parsed.data.name)).id;
  } catch {
    return fail("The folder couldn't be created. Try again.");
  }
  revalidatePath("/", "layout");
  redirect(`/map/${themeId}?folder=${folderId}`);
}

// A "use server" file may only export async functions; the form repeats this limit.
const DESCRIPTION_MAX = 280;

const description = z
  .string()
  .trim()
  .max(DESCRIPTION_MAX, `Keep the description under ${DESCRIPTION_MAX} characters.`)
  .transform((v) => (v ? v : null));

/** Rename a theme and/or change its description. The self theme keeps its name. */
export async function editTheme(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = z
    .object({ id, description })
    .safeParse({ id: formData.get("id"), description: formData.get("description") ?? "" });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const repo = (await getRepository());
  const theme = await repo.getTheme(parsed.data.id);
  if (!theme) return fail("That theme couldn't be found.");
  let newName: string | undefined;
  if (!theme.isSelf) {
    const n = name("theme", 60).safeParse(formData.get("name") ?? "");
    if (!n.success) return fail(n.error.issues[0].message);
    newName = n.data;
  }
  try {
    await repo.updateTheme(theme.id, { name: newName, description: parsed.data.description });
  } catch (err) {
    return fail(err instanceof ThemeNameTakenError ? "Another theme already has that name." : "Your changes couldn't be saved. Try again.");
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null, stamp: Date.now() };
}

/** Rename a folder and/or change its description. */
export async function editFolder(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = z.object({ id, name: name("folder", 80), description }).safeParse({
    id: formData.get("id"),
    name: formData.get("name") ?? "",
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { id: folderId, ...patch } = parsed.data;
  try {
    await (await getRepository()).updateFolder(folderId, patch);
  } catch {
    return fail("Your changes couldn't be saved. Try again.");
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null, stamp: Date.now() };
}

/**
 * Move a folder: `to` is "theme:<id>" (the theme's top level), "folder:<id>"
 * (inside that folder) or "new-theme" (the folder becomes a theme of its own).
 */
export async function moveFolder(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const folderId = id.safeParse(formData.get("id"));
  if (!folderId.success) return fail("That folder couldn't be found.");
  const to = formData.get("to");
  const repo = (await getRepository());
  let destination: string;
  try {
    if (to === "new-theme") {
      const theme = await repo.folderToTheme(folderId.data);
      destination = `/map/${theme.id}`;
    } else {
      const target = parseRef(to);
      if (!target || target.kind === "doc") return fail("Choose where the folder should go.");
      if (target.kind === "theme") {
        await repo.moveFolder(folderId.data, { themeId: target.id, parentId: null });
        destination = `/map/${target.id}?folder=${folderId.data}`;
      } else {
        const parent = (await loadLibrary(repo)).folders.find((f) => f.id === target.id);
        if (!parent) return fail("That folder couldn't be found.");
        const moved = await repo.moveFolder(folderId.data, { themeId: parent.themeId, parentId: parent.id });
        destination = `/map/${parent.themeId}?folder=${moved.id}`;
      }
    }
  } catch (err) {
    if (err instanceof ThemeNameTakenError) return fail("A theme with this folder's name already exists. Rename the folder first.");
    if (err instanceof InvalidMoveError) return fail("A folder can't go inside itself or one of its own folders.");
    return fail("The folder couldn't be moved. Try again.");
  }
  revalidatePath("/", "layout");
  redirect(destination);
}

/** Move a file: `to` is "theme:<id>" (the theme's top level) or "folder:<id>". */
export async function moveDocTo(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const docId = id.safeParse(formData.get("id"));
  const target = parseRef(formData.get("to"));
  if (!docId.success) return fail("That file couldn't be found.");
  if (!target || target.kind === "doc") return fail("Choose where the file should go.");
  const repo = (await getRepository());
  try {
    if (target.kind === "theme") {
      await repo.moveDoc(docId.data, { themeId: target.id, folderId: null });
    } else {
      const folder = (await loadLibrary(repo)).folders.find((f) => f.id === target.id);
      if (!folder) return fail("That folder couldn't be found.");
      await repo.moveDoc(docId.data, { themeId: folder.themeId, folderId: folder.id });
    }
  } catch {
    return fail("The file couldn't be moved. Try again.");
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null, stamp: Date.now() };
}

/** Draw a connection between two things in the Library. */
export async function connect(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const a = parseRef(formData.get("from"));
  const b = parseRef(formData.get("to"));
  if (!a) return fail("That couldn't be found.");
  if (!b) return fail("Choose something to connect to.");
  if (a.kind === b.kind && a.id === b.id) return fail("Choose something other than this.");
  try {
    await (await getRepository()).createConnection(a, b);
  } catch {
    return fail("The connection couldn't be made. Try again.");
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null, stamp: Date.now() };
}

export async function disconnect(formData: FormData): Promise<void> {
  await requireOwner();
  const connectionId = id.safeParse(formData.get("id"));
  if (!connectionId.success) return;
  await (await getRepository()).deleteConnection(connectionId.data);
  revalidatePath("/", "layout");
}

const newDocSchema = z.object({
  themeId: id,
  folderId: optionalId,
  title: z.string().trim().min(1, "Give the file a title first.").max(160, "Keep the title under 160 characters."),
  kind: z.enum(["note", "lesson"]),
});

export async function createDoc(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = newDocSchema.safeParse({
    themeId: formData.get("themeId"),
    folderId: formData.get("folderId") ?? undefined,
    title: formData.get("title") ?? "",
    kind: formData.get("kind") ?? "note",
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  let docId: string;
  try {
    docId = (await (await getRepository()).createDoc(parsed.data)).id;
  } catch {
    return fail("The file couldn't be created. Try again.");
  }
  revalidatePath("/", "layout");
  redirect(`/doc/${docId}`);
}

const updateDocSchema = z.object({
  id,
  title: z.string().trim().min(1, "A file needs a title.").max(160, "Keep the title under 160 characters."),
  body: z.string().max(400000, "This file is too long to save in one piece."),
  kind: z.enum(["note", "lesson"]),
  shared: z.boolean(),
});

export async function saveDoc(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = updateDocSchema.safeParse({
    id: formData.get("id"),
    title: formData.get("title") ?? "",
    body: formData.get("body") ?? "",
    kind: formData.get("kind") ?? "note",
    shared: formData.get("shared") === "on",
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { id: docId, ...patch } = parsed.data;
  // Only what the editor makes is kept: no scripts, styles or outside pictures.
  patch.body = cleanDocHtml(patch.body);
  try {
    await (await getRepository()).updateDoc(docId, patch);
  } catch {
    return fail("Your changes couldn't be saved. Try again.");
  }
  revalidatePath("/", "layout");
  return { ok: true, error: null, stamp: Date.now() };
}

/** About 2 MB of picture once shrunk in the browser. */
const IMAGE_MAX = 2_800_000;

/** Keep a picture pasted or dropped into a file. Returns where it is served, or an error. */
export async function uploadDocImage(docId: string, dataUrl: string): Promise<{ src: string } | { error: string }> {
  if (!(await isOwner())) return { error: "Only the owner can change this." };
  if (typeof docId !== "string" || !/^[\w-]{1,64}$/.test(docId)) return { error: "That file couldn't be found." };
  if (typeof dataUrl !== "string" || !/^data:image\/(webp|jpeg|png|gif);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
    return { error: "Only pictures can be pasted here." };
  }
  if (dataUrl.length > IMAGE_MAX) return { error: "That picture is too big. Try a smaller one." };
  try {
    const { id: imageId } = await (await getRepository()).saveDocImage(docId, dataUrl);
    return { src: `/doc/${docId}/image/${imageId}` };
  } catch {
    return { error: "The picture couldn't be saved. Try again." };
  }
}

export async function deleteDoc(formData: FormData): Promise<void> {
  await requireOwner();
  const docId = id.parse(formData.get("id"));
  const repo = (await getRepository());
  const doc = await repo.getDoc(docId);
  if (!doc) redirect("/map");
  await repo.deleteDoc(docId);
  revalidatePath("/", "layout");
  redirect(`/map/${doc.themeId}${doc.folderId ? `?folder=${doc.folderId}` : ""}`);
}

export async function deleteFolder(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = z.object({ id, themeId: id, parentId: optionalId }).safeParse({
    id: formData.get("id"),
    themeId: formData.get("themeId"),
    parentId: formData.get("parentId") ?? undefined,
  });
  if (!parsed.success) return fail("That folder couldn't be found.");
  try {
    await (await getRepository()).deleteFolder(parsed.data.id);
  } catch (err) {
    return fail(err instanceof FolderNotEmptyError ? "Empty the folder first, then delete it." : "The folder couldn't be deleted.");
  }
  revalidatePath("/", "layout");
  redirect(`/map/${parsed.data.themeId}${parsed.data.parentId ? `?folder=${parsed.data.parentId}` : ""}`);
}

const positionSchema = z.object({
  themeId: id,
  x: z.number().finite().min(-20000).max(20000),
  y: z.number().finite().min(-20000).max(20000),
});

/** Called from the map when a planet is dropped. Quiet: no redirect, no form state. */
export async function moveTheme(themeId: string, x: number, y: number): Promise<{ ok: boolean }> {
  await requireOwner();
  const parsed = positionSchema.safeParse({ themeId, x, y });
  if (!parsed.success) return { ok: false };
  try {
    await (await getRepository()).setThemePosition(parsed.data.themeId, Math.round(parsed.data.x), Math.round(parsed.data.y));
  } catch {
    return { ok: false };
  }
  revalidatePath("/map");
  return { ok: true };
}

/** Pictures arrive already cropped and shrunk in the browser; this is a safety limit, not a target. */
const MAX_IMAGE_CHARS = 600_000;
const imageSchema = z
  .string()
  .max(MAX_IMAGE_CHARS, "That picture is too large. Try a smaller one.")
  .regex(/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/, "That file isn't a picture Quanify can use.");

const lookSchema = z.object({
  themeId: id,
  surface: z.enum(["auto", ...SURFACES]),
  image: z.union([z.literal("keep"), z.literal("remove"), imageSchema]),
});

/** Change how a theme's planet looks: its pattern, or the owner's own picture. */
export async function setPlanetLook(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!(await isOwner())) return { ok: false, error: "Only the owner can change this.", stamp: Date.now() };
  const parsed = lookSchema.safeParse({
    themeId: formData.get("themeId"),
    surface: formData.get("surface") ?? "auto",
    image: formData.get("image") || "keep",
  });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { themeId, surface, image } = parsed.data;
  try {
    await (await getRepository()).setThemeLook(themeId, {
      surface: surface === "auto" ? null : surface,
      image: image === "keep" ? undefined : image === "remove" ? null : image,
    });
  } catch {
    return fail("The planet couldn't be changed. Try again.");
  }
  revalidatePath("/map", "layout");
  return { ok: true, error: null, stamp: Date.now() };
}
