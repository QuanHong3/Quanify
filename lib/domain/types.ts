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
  /** Where the owner dragged the planet, as an offset from the centre planet; null until moved. */
  position: { x: number; y: number } | null;
  /** How the planet looks. */
  look: PlanetLook;
  /** The centre planet, QUAN: the owner's notes about themself. Exactly one theme is the self. */
  isSelf: boolean;
  /** A line or two the owner wrote about the theme. Visitors can read it. */
  description: string | null;
  createdAt: string;
}

export const SURFACES = ["bands", "rock", "storm", "ice"] as const;
export type Surface = (typeof SURFACES)[number];

export interface PlanetLook {
  /** A chosen pattern; null lets the planet's id pick one. */
  surface: Surface | null;
  /** Set when the owner uploaded a picture; changes with every upload (used to bust caches). */
  imageStamp: string | null;
}

export interface Folder {
  id: string;
  themeId: string;
  /** null when the folder sits directly in the theme. */
  parentId: string | null;
  name: string;
  /** A line or two the owner wrote about the folder. Visitors can read it. */
  description: string | null;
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

/** Something in the Library a connection can point at. */
export type NodeKind = "theme" | "folder" | "doc";
export interface NodeRef {
  kind: NodeKind;
  id: string;
}

/** A line the owner drew between two things: themes, folders or files. Undirected. */
export interface Connection {
  id: string;
  a: NodeRef;
  b: NodeRef;
  createdAt: string;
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
  /** Words written in this theme's files, lessons and captured notes: how much has been invested in it. */
  words: number;
}

/** A goal the owner wants to arrive at. Drawn as the brightest star of its constellation. */
export interface Journey {
  id: string;
  title: string;
  createdAt: string;
}

/**
 * One step toward a goal, drawn backwards from it: it leads to a later step,
 * or straight to the goal when leadsTo is null.
 */
export interface JourneyStep {
  id: string;
  journeyId: string;
  leadsTo: string | null;
  title: string;
  doneAt: string | null;
  createdAt: string;
}

/** Something learned along a journey, optionally about one step. */
export interface JourneyNote {
  id: string;
  journeyId: string;
  stepId: string | null;
  body: string;
  createdAt: string;
}
