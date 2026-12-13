import type { SupabaseClient } from "@supabase/supabase-js";
import { scopedClient, type Db } from "./scoped-client";
import { byTime } from "@/lib/domain/day";
import { wordCount } from "@/lib/domain/words";
import { SELF_NAME } from "@/lib/domain/self";
import type {
  Annotation,
  Connection,
  Journey,
  JourneyStep,
  JourneyNote,
  Day,
  DayKey,
  Doc,
  DocKind,
  Folder,
  NodeKind,
  NodeRef,
  Note,
  NoteWithContext,
  Surface,
  Theme,
  ThemeCounts,
} from "@/lib/domain/types";
import { SURFACES } from "@/lib/domain/types";
import { subtreeIds } from "@/lib/library/tree";
import {
  FolderNotEmptyError,
  InvalidMoveError,
  NotFoundError,
  ThemeNameTakenError,
  type DocPatch,
  type NewDoc,
  type NewNote,
  type PlacePatch,
  type Repository,
  type SharedDoc,
} from "./repository";

type ThemeRow = {
  id: string;
  name: string;
  color_index: number;
  pos_x: number | null;
  pos_y: number | null;
  surface: string | null;
  image_stamp: string | null;
  is_self: boolean;
  description: string | null;
  created_at: string;
};
/** Every theme column except the picture, which is read on its own. */
const THEME_COLS = "id, name, color_index, pos_x, pos_y, surface, image_stamp, is_self, description, created_at";
type FolderRow = {
  id: string;
  theme_id: string;
  parent_id: string | null;
  name: string;
  description: string | null;
  created_at: string;
};
type DocRow = {
  id: string;
  theme_id: string;
  folder_id: string | null;
  title: string;
  body: string;
  kind: DocKind;
  shared: boolean;
  created_at: string;
  updated_at: string;
};
type NoteRow = { id: string; theme_id: string; day: string; body: string; shared: boolean; created_at: string };
type AnnotationRow = { id: string; note_id: string; day: string; body: string; created_at: string };
type DayRow = { day: string; direction: string | null; reflection: string | null; updated_at: string | null };
type ConnectionRow = { id: string; a_kind: NodeKind; a_id: string; b_kind: NodeKind; b_id: string; created_at: string };
const toConnection = (r: ConnectionRow): Connection => ({
  id: r.id,
  a: { kind: r.a_kind, id: r.a_id },
  b: { kind: r.b_kind, id: r.b_id },
  createdAt: r.created_at,
});

const toTheme = (r: ThemeRow): Theme => ({
  id: r.id,
  name: r.name,
  colorIndex: r.color_index,
  position: r.pos_x == null || r.pos_y == null ? null : { x: r.pos_x, y: r.pos_y },
  look: {
    surface: (SURFACES as readonly string[]).includes(r.surface ?? "") ? (r.surface as Surface) : null,
    imageStamp: r.image_stamp,
  },
  isSelf: r.is_self ?? false,
  description: r.description ?? null,
  createdAt: r.created_at,
});
const toFolder = (r: FolderRow): Folder => ({
  id: r.id,
  themeId: r.theme_id,
  parentId: r.parent_id,
  name: r.name,
  description: r.description ?? null,
  createdAt: r.created_at,
});
const toDoc = (r: DocRow): Doc => ({
  id: r.id,
  themeId: r.theme_id,
  folderId: r.folder_id,
  title: r.title,
  body: r.body,
  kind: r.kind,
  shared: r.shared,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
const toNote = (r: NoteRow): Note => ({
  id: r.id,
  themeId: r.theme_id,
  day: r.day,
  body: r.body,
  shared: r.shared,
  createdAt: r.created_at,
});
const toAnnotation = (r: AnnotationRow): Annotation => ({
  id: r.id,
  noteId: r.note_id,
  day: r.day,
  body: r.body,
  createdAt: r.created_at,
});
const toDay = (r: DayRow): Day => ({
  day: r.day,
  direction: r.direction,
  reflection: r.reflection,
  updatedAt: r.updated_at,
});
const blankDay = (day: DayKey): Day => ({ day, direction: null, reflection: null, updatedAt: null });

function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

type JourneyRow = { id: string; title: string; created_at: string };
type StepRow = {
  id: string;
  journey_id: string;
  leads_to: string | null;
  title: string;
  done_at: string | null;
  created_at: string;
};
const toJourney = (r: JourneyRow): Journey => ({ id: r.id, title: r.title, createdAt: r.created_at });
const toStep = (r: StepRow): JourneyStep => ({
  id: r.id,
  journeyId: r.journey_id,
  leadsTo: r.leads_to,
  title: r.title,
  doneAt: r.done_at,
  createdAt: r.created_at,
});

type JourneyNoteRow = { id: string; journey_id: string; step_id: string | null; body: string; created_at: string };
const toJourneyNote = (r: JourneyNoteRow): JourneyNote => ({
  id: r.id,
  journeyId: r.journey_id,
  stepId: r.step_id,
  body: r.body,
  createdAt: r.created_at,
});

const NOTE_SELECT = `*, themes(${THEME_COLS}), annotations(*)`;
type NoteJoin = NoteRow & { themes: ThemeRow; annotations: AnnotationRow[] };
const toNoteWithContext = (r: NoteJoin): NoteWithContext => ({
  ...toNote(r),
  theme: toTheme(r.themes),
  annotations: r.annotations.map(toAnnotation).sort((a, b) => byTime(a.createdAt, b.createdAt)),
});

/**
 * Production store for one account's space. Server-only: the client uses the
 * service-role key, and scopedClient limits every query to this owner's rows.
 */
export class SupabaseRepository implements Repository {
  private readonly db: Db;

  constructor(client: SupabaseClient, owner: string) {
    this.db = scopedClient(client, owner);
  }

  // Themes

  async listThemes(): Promise<Theme[]> {
    return must<ThemeRow[]>(await this.db.from("themes").select(THEME_COLS).order("name")).map(toTheme);
  }

  async getTheme(id: string): Promise<Theme | null> {
    const row = must<ThemeRow | null>(await this.db.from("themes").select(THEME_COLS).eq("id", id).maybeSingle());
    return row ? toTheme(row) : null;
  }

  async createTheme(name: string): Promise<Theme> {
    const existing = must<ThemeRow[]>(await this.db.from("themes").select(THEME_COLS).ilike("name", name));
    const exact = existing.find((t) => t.name.toLowerCase() === name.toLowerCase());
    if (exact) return toTheme(exact);
    const { count } = await this.db.from("themes").select("id", { count: "exact", head: true }).eq("is_self", false);
    const row = must<ThemeRow>(
      await this.db
        .from("themes")
        .insert({ name, color_index: count ?? 0 })
        .select(THEME_COLS)
        .single(),
    );
    return toTheme(row);
  }

  async findSelfTheme(): Promise<Theme | null> {
    const found = must<ThemeRow | null>(
      await this.db.from("themes").select(THEME_COLS).eq("is_self", true).maybeSingle(),
    );
    return found ? toTheme(found) : null;
  }

  async selfTheme(name: string = SELF_NAME): Promise<Theme> {
    const found = await this.findSelfTheme();
    if (found) return found;
    const { data, error } = await this.db
      .from("themes")
      .insert({ name, color_index: -1, is_self: true })
      .select(THEME_COLS)
      .single();
    if (data) return toTheme(data as ThemeRow);
    // Another request created it first (unique index); read it back.
    const again = must<ThemeRow | null>(
      await this.db.from("themes").select(THEME_COLS).eq("is_self", true).maybeSingle(),
    );
    if (again) return toTheme(again);
    throw error ?? new Error("Couldn't create the self theme");
  }

  async setThemePosition(id: string, x: number, y: number): Promise<void> {
    const rows = must<ThemeRow[]>(await this.db.from("themes").update({ pos_x: x, pos_y: y }).eq("id", id).select("id"));
    if (rows.length === 0) throw new NotFoundError("Theme");
  }

  async setThemeLook(id: string, look: { surface: Surface | null; image?: string | null }): Promise<void> {
    const patch: Record<string, unknown> = { surface: look.surface };
    if (look.image !== undefined) {
      patch.image = look.image;
      patch.image_stamp = look.image ? new Date().toISOString() : null;
    }
    const rows = must<{ id: string }[]>(await this.db.from("themes").update(patch).eq("id", id).select("id"));
    if (rows.length === 0) throw new NotFoundError("Theme");
  }

  async updateTheme(id: string, patch: PlacePatch): Promise<Theme> {
    const update: Record<string, unknown> = {};
    if (patch.name !== undefined) {
      const same = must<{ id: string; name: string }[]>(
        await this.db.from("themes").select("id, name").ilike("name", patch.name),
      );
      const lower = patch.name.toLowerCase();
      if (same.some((t) => t.id !== id && t.name.toLowerCase() === lower)) throw new ThemeNameTakenError();
      update.name = patch.name;
    }
    if (patch.description !== undefined) update.description = patch.description;
    if (Object.keys(update).length === 0) {
      const current = await this.getTheme(id);
      if (!current) throw new NotFoundError("Theme");
      return current;
    }
    const { data, error } = await this.db.from("themes").update(update).eq("id", id).select(THEME_COLS);
    // 23505: the unique name index caught a race with another rename.
    if (error && (error as { code?: string }).code === "23505") throw new ThemeNameTakenError();
    const rows = must<ThemeRow[]>({ data, error });
    if (rows.length === 0) throw new NotFoundError("Theme");
    return toTheme(rows[0]);
  }

  async getThemeImage(id: string): Promise<string | null> {
    const row = must<{ image: string | null } | null>(
      await this.db.from("themes").select("image").eq("id", id).maybeSingle(),
    );
    return row?.image ?? null;
  }

  async themeCounts(): Promise<ThemeCounts[]> {
    const [themes, folders, docs, notes] = await Promise.all([
      this.db.from("themes").select("id"),
      this.db.from("folders").select("theme_id"),
      this.db.from("docs").select("theme_id, kind, body"),
      this.db.from("notes").select("theme_id, body"),
    ]);
    const f = must<{ theme_id: string }[]>(folders);
    const d = must<{ theme_id: string; kind: DocKind; body: string }[]>(docs);
    const n = must<{ theme_id: string; body: string }[]>(notes);
    return must<{ id: string }[]>(themes).map(({ id }) => ({
      themeId: id,
      folders: f.filter((x) => x.theme_id === id).length,
      notes: d.filter((x) => x.theme_id === id && x.kind === "note").length,
      lessons: d.filter((x) => x.theme_id === id && x.kind === "lesson").length,
      captured: n.filter((x) => x.theme_id === id).length,
      words:
        d.filter((x) => x.theme_id === id).reduce((sum, x) => sum + wordCount(x.body), 0) +
        n.filter((x) => x.theme_id === id).reduce((sum, x) => sum + wordCount(x.body), 0),
    }));
  }

  // Library

  async listFolders(themeId: string): Promise<Folder[]> {
    return must<FolderRow[]>(await this.db.from("folders").select("*").eq("theme_id", themeId).order("name")).map(
      toFolder,
    );
  }

  async createFolder(themeId: string, parentId: string | null, name: string): Promise<Folder> {
    if (parentId) {
      const parent = must<FolderRow | null>(
        await this.db.from("folders").select("*").eq("id", parentId).eq("theme_id", themeId).maybeSingle(),
      );
      if (!parent) throw new NotFoundError("Folder");
    }
    const row = must<FolderRow>(
      await this.db.from("folders").insert({ theme_id: themeId, parent_id: parentId, name }).select().single(),
    );
    return toFolder(row);
  }

  async updateFolder(id: string, patch: PlacePatch): Promise<Folder> {
    const update: Record<string, unknown> = {};
    if (patch.name !== undefined) update.name = patch.name;
    if (patch.description !== undefined) update.description = patch.description;
    const query =
      Object.keys(update).length === 0
        ? this.db.from("folders").select("*").eq("id", id)
        : this.db.from("folders").update(update).eq("id", id).select();
    const rows = must<FolderRow[]>(await query);
    if (rows.length === 0) throw new NotFoundError("Folder");
    return toFolder(rows[0]);
  }

  async deleteFolder(id: string): Promise<void> {
    const [children, docs] = await Promise.all([
      this.db.from("folders").select("id", { count: "exact", head: true }).eq("parent_id", id),
      this.db.from("docs").select("id", { count: "exact", head: true }).eq("folder_id", id),
    ]);
    if ((children.count ?? 0) > 0 || (docs.count ?? 0) > 0) throw new FolderNotEmptyError();
    must(await this.db.from("folders").delete().eq("id", id));
    await this.unlink("folder", id);
  }

  async moveFolder(id: string, to: { themeId: string; parentId: string | null }): Promise<Folder> {
    const folder = must<FolderRow | null>(await this.db.from("folders").select("*").eq("id", id).maybeSingle());
    if (!folder) throw new NotFoundError("Folder");
    const theme = must<{ id: string } | null>(await this.db.from("themes").select("id").eq("id", to.themeId).maybeSingle());
    if (!theme) throw new NotFoundError("Theme");
    const all = must<FolderRow[]>(await this.db.from("folders").select("*").eq("theme_id", folder.theme_id));
    const inside = [...subtreeIds(all.map(toFolder), id)];
    if (to.parentId) {
      const parent = must<FolderRow | null>(
        await this.db.from("folders").select("*").eq("id", to.parentId).eq("theme_id", to.themeId).maybeSingle(),
      );
      if (!parent) throw new NotFoundError("Folder");
      if (inside.includes(parent.id)) throw new InvalidMoveError();
    }
    // Not atomic: the folder is re-parented last, so a half-done move still leaves a valid tree.
    if (to.themeId !== folder.theme_id) {
      must(await this.db.from("docs").update({ theme_id: to.themeId }).in("folder_id", inside));
      must(await this.db.from("folders").update({ theme_id: to.themeId }).in("id", inside));
    }
    const row = must<FolderRow>(
      await this.db.from("folders").update({ parent_id: to.parentId }).eq("id", id).select().single(),
    );
    return toFolder(row);
  }

  async folderToTheme(id: string): Promise<Theme> {
    const folder = must<FolderRow | null>(await this.db.from("folders").select("*").eq("id", id).maybeSingle());
    if (!folder) throw new NotFoundError("Folder");
    const same = must<{ name: string }[]>(await this.db.from("themes").select("name").ilike("name", folder.name));
    if (same.some((t) => t.name.toLowerCase() === folder.name.toLowerCase())) throw new ThemeNameTakenError();
    const created = await this.createTheme(folder.name);
    const theme = await this.updateTheme(created.id, { description: folder.description });
    const all = must<FolderRow[]>(await this.db.from("folders").select("*").eq("theme_id", folder.theme_id));
    const inside = [...subtreeIds(all.map(toFolder), id)];
    must(await this.db.from("docs").update({ theme_id: theme.id }).in("folder_id", inside));
    must(await this.db.from("docs").update({ folder_id: null }).eq("folder_id", id));
    must(await this.db.from("folders").update({ theme_id: theme.id }).in("id", inside));
    must(await this.db.from("folders").update({ parent_id: null }).eq("parent_id", id));
    // Lines drawn to the folder now go to the new theme.
    must(await this.db.from("connections").update({ a_kind: "theme", a_id: theme.id }).eq("a_kind", "folder").eq("a_id", id));
    must(await this.db.from("connections").update({ b_kind: "theme", b_id: theme.id }).eq("b_kind", "folder").eq("b_id", id));
    must(await this.db.from("folders").delete().eq("id", id));
    return theme;
  }

  async listDocs(themeId: string): Promise<Doc[]> {
    return must<DocRow[]>(await this.db.from("docs").select("*").eq("theme_id", themeId).order("title")).map(toDoc);
  }

  async getDoc(id: string): Promise<Doc | null> {
    const row = must<DocRow | null>(await this.db.from("docs").select("*").eq("id", id).maybeSingle());
    return row ? toDoc(row) : null;
  }

  async createDoc(input: NewDoc): Promise<Doc> {
    const row = must<DocRow>(
      await this.db
        .from("docs")
        .insert({
          theme_id: input.themeId,
          folder_id: input.folderId,
          title: input.title,
          body: input.body ?? "",
          kind: input.kind,
        })
        .select()
        .single(),
    );
    return toDoc(row);
  }

  async updateDoc(id: string, patch: DocPatch): Promise<Doc> {
    const row = must<DocRow | null>(
      await this.db
        .from("docs")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .maybeSingle(),
    );
    if (!row) throw new NotFoundError("File");
    return toDoc(row);
  }

  async moveDoc(id: string, to: { themeId: string; folderId: string | null }): Promise<Doc> {
    if (to.folderId) {
      const folder = must<{ id: string } | null>(
        await this.db.from("folders").select("id").eq("id", to.folderId).eq("theme_id", to.themeId).maybeSingle(),
      );
      if (!folder) throw new NotFoundError("Folder");
    } else {
      const theme = must<{ id: string } | null>(await this.db.from("themes").select("id").eq("id", to.themeId).maybeSingle());
      if (!theme) throw new NotFoundError("Theme");
    }
    const row = must<DocRow | null>(
      await this.db
        .from("docs")
        .update({ theme_id: to.themeId, folder_id: to.folderId })
        .eq("id", id)
        .select()
        .maybeSingle(),
    );
    if (!row) throw new NotFoundError("File");
    return toDoc(row);
  }

  async listSharedDocs(): Promise<SharedDoc[]> {
    const rows = must<Array<DocRow & { themes: { name: string; color_index: number } | null }>>(
      await this.db.from("docs").select("*, themes(name, color_index)").eq("shared", true).order("updated_at", { ascending: false }),
    );
    return rows.map((r) => ({
      ...toDoc(r),
      themeName: r.themes?.name ?? "",
      themeColorIndex: r.themes?.color_index ?? 0,
    }));
  }

  async saveDocImage(docId: string, dataUrl: string): Promise<{ id: string }> {
    const row = must<{ id: string }>(
      await this.db.from("doc_images").insert({ doc_id: docId, data_url: dataUrl }).select("id").single(),
    );
    return { id: row.id };
  }

  async getDocImage(id: string): Promise<{ docId: string; dataUrl: string } | null> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const row = must<{ doc_id: string; data_url: string } | null>(
      await this.db.from("doc_images").select("doc_id, data_url").eq("id", id).maybeSingle(),
    );
    return row ? { docId: row.doc_id, dataUrl: row.data_url } : null;
  }

  async deleteDoc(id: string): Promise<void> {
    must(await this.db.from("docs").delete().eq("id", id));
    await this.unlink("doc", id);
  }

  // Connections

  /** Drop every connection that touches this node. */
  private async unlink(kind: NodeKind, id: string): Promise<void> {
    must(
      await this.db
        .from("connections")
        .delete()
        .or(`and(a_kind.eq.${kind},a_id.eq.${id}),and(b_kind.eq.${kind},b_id.eq.${id})`),
    );
  }

  async listConnections(): Promise<Connection[]> {
    return must<ConnectionRow[]>(await this.db.from("connections").select("*").order("created_at")).map(toConnection);
  }

  async createConnection(a: NodeRef, b: NodeRef): Promise<Connection> {
    const table = { theme: "themes", folder: "folders", doc: "docs" } as const;
    for (const r of [a, b]) {
      const row = must<{ id: string } | null>(await this.db.from(table[r.kind]).select("id").eq("id", r.id).maybeSingle());
      if (!row) throw new NotFoundError("Connection end");
    }
    const existing = must<ConnectionRow[]>(
      await this.db
        .from("connections")
        .select("*")
        .or(
          `and(a_kind.eq.${a.kind},a_id.eq.${a.id},b_kind.eq.${b.kind},b_id.eq.${b.id}),` +
            `and(a_kind.eq.${b.kind},a_id.eq.${b.id},b_kind.eq.${a.kind},b_id.eq.${a.id})`,
        ),
    );
    if (existing.length > 0) return toConnection(existing[0]);
    const row = must<ConnectionRow>(
      await this.db
        .from("connections")
        .insert({ a_kind: a.kind, a_id: a.id, b_kind: b.kind, b_id: b.id })
        .select()
        .single(),
    );
    return toConnection(row);
  }

  async deleteConnection(id: string): Promise<void> {
    must(await this.db.from("connections").delete().eq("id", id));
  }

  // Journeys

  async listJourneys(): Promise<Journey[]> {
    return must<JourneyRow[]>(await this.db.from("journeys").select("*").order("created_at")).map(toJourney);
  }

  async getJourney(id: string): Promise<Journey | null> {
    const row = must<JourneyRow | null>(await this.db.from("journeys").select("*").eq("id", id).maybeSingle());
    return row ? toJourney(row) : null;
  }

  async createJourney(title: string): Promise<Journey> {
    return toJourney(must<JourneyRow>(await this.db.from("journeys").insert({ title }).select().single()));
  }

  async renameJourney(id: string, title: string): Promise<void> {
    const rows = must<JourneyRow[]>(await this.db.from("journeys").update({ title }).eq("id", id).select());
    if (rows.length === 0) throw new NotFoundError("Journey");
  }

  async deleteJourney(id: string): Promise<void> {
    must(await this.db.from("journeys").delete().eq("id", id));
  }

  async listSteps(journeyId?: string): Promise<JourneyStep[]> {
    let q = this.db.from("journey_steps").select("*");
    if (journeyId) q = q.eq("journey_id", journeyId);
    return must<StepRow[]>(await q.order("created_at")).map(toStep);
  }

  async addStep(journeyId: string, leadsTo: string | null, title: string): Promise<JourneyStep> {
    if (!(await this.getJourney(journeyId))) throw new NotFoundError("Journey");
    if (leadsTo) {
      const next = must<StepRow | null>(
        await this.db.from("journey_steps").select("*").eq("id", leadsTo).eq("journey_id", journeyId).maybeSingle(),
      );
      if (!next) throw new NotFoundError("Step");
    }
    return toStep(
      must<StepRow>(
        await this.db.from("journey_steps").insert({ journey_id: journeyId, leads_to: leadsTo, title }).select().single(),
      ),
    );
  }

  async updateStep(id: string, patch: { title?: string; done?: boolean }): Promise<void> {
    const row = must<StepRow | null>(await this.db.from("journey_steps").select("*").eq("id", id).maybeSingle());
    if (!row) throw new NotFoundError("Step");
    const change: Partial<StepRow> = {};
    if (patch.title !== undefined) change.title = patch.title;
    if (patch.done !== undefined) change.done_at = patch.done ? (row.done_at ?? new Date().toISOString()) : null;
    must(await this.db.from("journey_steps").update(change).eq("id", id));
  }

  async deleteStep(id: string): Promise<void> {
    const row = must<StepRow | null>(await this.db.from("journey_steps").select("*").eq("id", id).maybeSingle());
    if (!row) return;
    must(await this.db.from("journey_steps").update({ leads_to: row.leads_to }).eq("leads_to", id));
    must(await this.db.from("journey_steps").delete().eq("id", id));
  }

  async listJourneyNotes(journeyId: string): Promise<JourneyNote[]> {
    return must<JourneyNoteRow[]>(
      await this.db.from("journey_notes").select("*").eq("journey_id", journeyId).order("created_at", { ascending: false }),
    ).map(toJourneyNote);
  }

  async addJourneyNote(journeyId: string, stepId: string | null, body: string): Promise<JourneyNote> {
    if (!(await this.getJourney(journeyId))) throw new NotFoundError("Journey");
    if (stepId) {
      const step = must<StepRow | null>(
        await this.db.from("journey_steps").select("*").eq("id", stepId).eq("journey_id", journeyId).maybeSingle(),
      );
      if (!step) throw new NotFoundError("Step");
    }
    return toJourneyNote(
      must<JourneyNoteRow>(
        await this.db.from("journey_notes").insert({ journey_id: journeyId, step_id: stepId, body }).select().single(),
      ),
    );
  }

  async deleteJourneyNote(id: string): Promise<void> {
    must(await this.db.from("journey_notes").delete().eq("id", id));
  }

  // Today

  async getDay(day: DayKey): Promise<Day> {
    const row = must<DayRow | null>(await this.db.from("days").select("*").eq("day", day).maybeSingle());
    return row ? toDay(row) : blankDay(day);
  }

  private async patchDay(day: DayKey, patch: Partial<Pick<DayRow, "direction" | "reflection">>): Promise<Day> {
    const row = must<DayRow>(
      await this.db
        .from("days")
        .upsert({ day, ...patch, updated_at: new Date().toISOString() }, { onConflict: "owner_id,day" })
        .select()
        .single(),
    );
    return toDay(row);
  }

  setDirection(day: DayKey, direction: string | null): Promise<Day> {
    return this.patchDay(day, { direction });
  }

  setReflection(day: DayKey, reflection: string | null): Promise<Day> {
    return this.patchDay(day, { reflection });
  }

  async createNote(input: NewNote): Promise<Note> {
    const themeId = "id" in input.theme ? input.theme.id : (await this.createTheme(input.theme.name)).id;
    const row = must<NoteRow>(
      await this.db.from("notes").insert({ theme_id: themeId, day: input.day, body: input.body }).select().single(),
    );
    return toNote(row);
  }

  async addAnnotation(noteId: string, day: DayKey, body: string): Promise<Annotation> {
    const row = must<AnnotationRow>(
      await this.db.from("annotations").insert({ note_id: noteId, day, body }).select().single(),
    );
    return toAnnotation(row);
  }

  async listNotes(range: { from: DayKey; to: DayKey }): Promise<NoteWithContext[]> {
    const rows = must<NoteJoin[]>(
      await this.db
        .from("notes")
        .select(NOTE_SELECT)
        .gte("day", range.from)
        .lte("day", range.to)
        .order("created_at", { ascending: false }),
    );
    return rows.map(toNoteWithContext);
  }

  async listThemeNotes(themeId: string): Promise<NoteWithContext[]> {
    const rows = must<NoteJoin[]>(
      await this.db
        .from("notes")
        .select(NOTE_SELECT)
        .eq("theme_id", themeId)
        .order("created_at", { ascending: false }),
    );
    return rows.map(toNoteWithContext);
  }

  async listRecentDays(before: DayKey, limit: number): Promise<Day[]> {
    const [noteDays, dayRowsRes] = await Promise.all([
      this.db.from("notes").select("day").lt("day", before).order("day", { ascending: false }).limit(limit * 50),
      this.db
        .from("days")
        .select("*")
        .lt("day", before)
        .or("direction.not.is.null,reflection.not.is.null")
        .order("day", { ascending: false })
        .limit(limit),
    ]);
    const dayRows = must<DayRow[]>(dayRowsRes);
    const keys = new Set<string>([...must<{ day: string }[]>(noteDays).map((r) => r.day), ...dayRows.map((r) => r.day)]);
    const picked = [...keys].sort().reverse().slice(0, limit);
    const known = new Map(dayRows.map((r) => [r.day, toDay(r)]));
    const missing = picked.filter((d) => !known.has(d));
    if (missing.length) {
      const extra = must<DayRow[]>(await this.db.from("days").select("*").in("day", missing));
      for (const r of extra) known.set(r.day, toDay(r));
    }
    return picked.map((day) => known.get(day) ?? blankDay(day));
  }
}
