import { byTime } from "@/lib/domain/day";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Annotation, Day, DayKey, Field, Note, NoteWithContext } from "@/lib/domain/types";
import type { NewNote, Repository } from "./repository";

type FieldRow = { id: string; name: string; color_index: number; created_at: string };
type NoteRow = { id: string; field_id: string; day: string; body: string; shared: boolean; created_at: string };
type AnnotationRow = { id: string; note_id: string; day: string; body: string; created_at: string };
type DayRow = { day: string; direction: string | null; updated_at: string | null };

const toField = (r: FieldRow): Field => ({ id: r.id, name: r.name, colorIndex: r.color_index, createdAt: r.created_at });
const toNote = (r: NoteRow): Note => ({
  id: r.id,
  fieldId: r.field_id,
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
const toDay = (r: DayRow): Day => ({ day: r.day, direction: r.direction, updatedAt: r.updated_at });

function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

/** Production store. Server-only: uses the service-role key. */
export class SupabaseRepository implements Repository {
  private readonly db: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.db = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
  }

  async listFields(): Promise<Field[]> {
    const rows = must<FieldRow[]>(await this.db.from("fields").select("*").order("name"));
    return rows.map(toField);
  }

  async getDay(day: DayKey): Promise<Day> {
    const row = must<DayRow | null>(await this.db.from("days").select("*").eq("day", day).maybeSingle());
    return row ? toDay(row) : { day, direction: null, updatedAt: null };
  }

  async setDirection(day: DayKey, direction: string | null): Promise<Day> {
    const row = must<DayRow>(
      await this.db
        .from("days")
        .upsert({ day, direction, updated_at: new Date().toISOString() })
        .select()
        .single(),
    );
    return toDay(row);
  }

  private async resolveField(input: NewNote["field"]): Promise<string> {
    if ("id" in input) return input.id;
    const existing = must<FieldRow[]>(await this.db.from("fields").select("*").ilike("name", input.name));
    const exact = existing.find((f) => f.name.toLowerCase() === input.name.toLowerCase());
    if (exact) return exact.id;
    const { count } = await this.db.from("fields").select("id", { count: "exact", head: true });
    const row = must<FieldRow>(
      await this.db
        .from("fields")
        .insert({ name: input.name, color_index: count ?? 0 })
        .select()
        .single(),
    );
    return row.id;
  }

  async createNote(input: NewNote): Promise<Note> {
    const fieldId = await this.resolveField(input.field);
    const row = must<NoteRow>(
      await this.db.from("notes").insert({ field_id: fieldId, day: input.day, body: input.body }).select().single(),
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
    const rows = must<(NoteRow & { fields: FieldRow; annotations: AnnotationRow[] })[]>(
      await this.db
        .from("notes")
        .select("*, fields(*), annotations(*)")
        .gte("day", range.from)
        .lte("day", range.to)
        .order("created_at", { ascending: false }),
    );
    return rows.map((r) => ({
      ...toNote(r),
      field: toField(r.fields),
      annotations: r.annotations.map(toAnnotation).sort((a, b) => byTime(a.createdAt, b.createdAt)),
    }));
  }

  async listRecentDays(before: DayKey, limit: number): Promise<Day[]> {
    const [noteDays, dirDays] = await Promise.all([
      this.db.from("notes").select("day").lt("day", before).order("day", { ascending: false }).limit(limit * 50),
      this.db
        .from("days")
        .select("*")
        .lt("day", before)
        .not("direction", "is", null)
        .order("day", { ascending: false })
        .limit(limit),
    ]);
    const dayRows = must<DayRow[]>(dirDays);
    const keys = new Set<string>([
      ...must<{ day: string }[]>(noteDays).map((r) => r.day),
      ...dayRows.map((r) => r.day),
    ]);
    const picked = [...keys].sort().reverse().slice(0, limit);
    const known = new Map(dayRows.map((r) => [r.day, toDay(r)]));
    const missing = picked.filter((d) => !known.has(d));
    if (missing.length) {
      const extra = must<DayRow[]>(await this.db.from("days").select("*").in("day", missing));
      for (const r of extra) known.set(r.day, toDay(r));
    }
    return picked.map((day) => known.get(day) ?? { day, direction: null, updatedAt: null });
  }
}
