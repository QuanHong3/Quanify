import type { Annotation, Day, DayKey, Field, Note, NoteWithContext } from "@/lib/domain/types";

export interface NewNote {
  day: DayKey;
  body: string;
  /** Either an existing field id or a new field name. */
  field: { id: string } | { name: string };
}

/**
 * Storage boundary. Pages and actions only talk to this interface, so the
 * backing store (local file in development, Supabase in production) can change
 * without touching UI code.
 */
export interface Repository {
  listFields(): Promise<Field[]>;
  getDay(day: DayKey): Promise<Day>;
  setDirection(day: DayKey, direction: string | null): Promise<Day>;
  createNote(input: NewNote): Promise<Note>;
  addAnnotation(noteId: string, day: DayKey, body: string): Promise<Annotation>;
  /** Notes captured on days in [from, to], newest first. */
  listNotes(range: { from: DayKey; to: DayKey }): Promise<NoteWithContext[]>;
  /** Most recent days before `before` that have a direction or notes. */
  listRecentDays(before: DayKey, limit: number): Promise<Day[]>;
}
