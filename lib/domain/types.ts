/**
 * Core domain model. Everything the app stores is one of these shapes,
 * independent of where it is stored (see lib/data).
 *
 * Two kinds of writing live here:
 * - Library: themes (planets) hold folders and files. Files stay editable.
 * - Today: notes captured during a day. They seal when the day ends; later
 *   thoughts are added as dated annotations.
 */

/** A calendar day in the owner's time zone, as YYYY-MM-DD. */
export type DayKey = string;

/** A main theme: a planet on the map. */
export interface Theme {
  id: string;
  name: string;
  /** Stable index into the theme colour palette. Assigned once, never reused. */
  colorIndex: number;
  /** Where the owner dragged the planet on the map (stage units); null until moved. */
  position: { x: number; y: number } | null;
  createdAt: string;
}

export interface Folder {
  id: string;
  themeId: string;
  /** null when the folder sits directly in the theme. */
  parentId: string | null;
  name: string;
  createdAt: string;
}

export type DocKind = "note" | "lesson";

/** A file in the Library. */
export interface Doc {
  id: string;
  themeId: string;
  /** null when the file sits directly in the theme. */
  folderId: string | null;
  title: string;
  body: string;
  kind: DocKind;
  /** Shared to the public Gallery. Private by default. */
  shared: boolean;
  createdAt: string;
  updatedAt: string;
}

/** A note captured on Today. Sealed once its day has passed. */
export interface Note {
  id: string;
  themeId: string;
  day: DayKey;
  body: string;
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
  /** Morning: the direction chosen for this day. */
  direction: string | null;
  /** Evening: what the day showed. */
  reflection: string | null;
  updatedAt: string | null;
}

export interface NoteWithContext extends Note {
  theme: Theme;
  annotations: Annotation[];
}

/** How much a theme holds, for sizing its planet. */
export interface ThemeCounts {
  themeId: string;
  folders: number;
  notes: number;
  lessons: number;
  captured: number;
}
