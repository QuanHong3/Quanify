/**
 * Core domain model. Everything the app stores is one of these shapes,
 * independent of where it is stored (see lib/data).
 */

/** A calendar day in the owner's time zone, as YYYY-MM-DD. */
export type DayKey = string;

export interface Field {
  id: string;
  name: string;
  /** Stable index into the field colour palette. Assigned once, never reused. */
  colorIndex: number;
  createdAt: string;
}

export interface Note {
  id: string;
  fieldId: string;
  /** The day the note was captured. Notes from past days are sealed. */
  day: DayKey;
  body: string;
  /** Shared to the public Gallery. Private by default. */
  shared: boolean;
  createdAt: string;
}

/** A later thought added to a note. Annotations are append-only. */
export interface Annotation {
  id: string;
  noteId: string;
  day: DayKey;
  body: string;
  createdAt: string;
}

export interface Day {
  day: DayKey;
  /** The direction the owner chose for this day, if any. */
  direction: string | null;
  updatedAt: string | null;
}

export interface NoteWithContext extends Note {
  field: Field;
  annotations: Annotation[];
}
