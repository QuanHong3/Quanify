// Copies everything from the local file store (.data) into the Supabase database,
// into the showcase account's space (the original owner's).
// Run once after setting up Supabase:  npm run import:supabase
// Safe to run again: rows are matched by id and updated, never duplicated.
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.

import fs from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const root = process.cwd();

async function loadEnv() {
  try {
    const text = await fs.readFile(path.join(root, ".env.local"), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // No .env.local: rely on the environment.
  }
}

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

await loadEnv();
// --dry: print the rows as JSON instead of sending them (for checking).
const dry = process.argv.includes("--dry");
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!dry && (!url || !key)) fail("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be in .env.local.");

const dataDir = path.join(root, ".data");
let store;
try {
  store = JSON.parse(await fs.readFile(path.join(dataDir, "quanify.json"), "utf8"));
} catch {
  fail("Could not read .data/quanify.json. Run this from the Quanify folder.");
}

const db = dry ? null : createClient(url, key, { auth: { persistSession: false } });
const dump = {};

let owner = null;
async function put(table, rows, onConflict = "id") {
  if (!dry) rows = rows.map((r) => ({ ...r, owner_id: owner }));
  if (dry) {
    dump[table] = rows;
    return;
  }
  if (rows.length === 0) return;
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + 200), { onConflict });
    if (error) fail(`Could not copy ${table}: ${error.message}`);
  }
  console.log(`  ${table}: ${rows.length}`);
}

const themes = (store.themes ?? store.fields ?? []).map((t) => ({
  id: t.id,
  name: t.name,
  color_index: t.colorIndex,
  pos_x: t.position?.x ?? null,
  pos_y: t.position?.y ?? null,
  surface: t.look?.surface ?? null,
  image: t.image ?? null,
  image_stamp: t.image ? (t.look?.imageStamp ?? new Date().toISOString()) : null,
  is_self: t.isSelf ?? false,
  description: t.description ?? null,
  created_at: t.createdAt,
}));

// Parents before children, so every folder's parent already exists.
const folderList = store.folders ?? [];
const placed = new Set();
const folders = [];
while (folders.length < folderList.length) {
  const before = folders.length;
  for (const f of folderList) {
    if (placed.has(f.id) || (f.parentId && !placed.has(f.parentId))) continue;
    placed.add(f.id);
    folders.push({
      id: f.id,
      theme_id: f.themeId,
      parent_id: f.parentId ?? null,
      name: f.name,
      description: f.description ?? null,
      created_at: f.createdAt,
    });
  }
  if (folders.length === before) fail("Some folders point to a parent that does not exist.");
}

const docs = (store.docs ?? []).map((d) => ({
  id: d.id,
  theme_id: d.themeId,
  folder_id: d.folderId ?? null,
  title: d.title,
  body: d.body ?? "",
  kind: d.kind ?? "note",
  shared: d.shared ?? false,
  created_at: d.createdAt,
  updated_at: d.updatedAt ?? d.createdAt,
}));

const images = [];
try {
  for (const name of await fs.readdir(path.join(dataDir, "images"))) {
    if (!name.endsWith(".json")) continue;
    const image = JSON.parse(await fs.readFile(path.join(dataDir, "images", name), "utf8"));
    if (!image.docId || !docs.some((d) => d.id === image.docId)) continue;
    images.push({ id: path.basename(name, ".json"), doc_id: image.docId, data_url: image.dataUrl });
  }
} catch {
  // No pictures yet.
}

const notes = (store.notes ?? []).map((n) => ({
  id: n.id,
  theme_id: n.themeId ?? n.fieldId,
  day: n.day,
  body: n.body,
  shared: n.shared ?? false,
  created_at: n.createdAt,
}));

const annotations = (store.annotations ?? []).map((a) => ({
  id: a.id,
  note_id: a.noteId,
  day: a.day,
  body: a.body,
  created_at: a.createdAt,
}));

const days = (store.days ?? []).map((d) => ({
  day: d.day,
  direction: d.direction ?? null,
  reflection: d.reflection ?? null,
  updated_at: d.updatedAt ?? null,
}));

const connections = (store.connections ?? []).map((c) => ({
  id: c.id,
  a_kind: c.a.kind,
  a_id: c.a.id,
  b_kind: c.b.kind,
  b_id: c.b.id,
  created_at: c.createdAt,
}));

if (!dry) console.log("Copying your Quanify data to Supabase:");

if (!dry) {
  const { data, error } = await db.from("accounts").select("id").eq("is_showcase", true).maybeSingle();
  if (error || !data) fail("No showcase account found. Run the database setup (0006_accounts.sql) first.");
  owner = data.id;
}

// Opening the online site before copying can create an empty "Quan" theme
// (or another theme with a clashing name). Remove such empty duplicates.
if (!dry) {
  const { data: existing, error } = await db.from("themes").select("id, name, is_self").eq("owner_id", owner);
  if (error) fail(`Could not read themes: ${error.message}`);
  const localIds = new Set(themes.map((t) => t.id));
  const names = new Set(themes.map((t) => t.name.toLowerCase()));
  for (const t of existing ?? []) {
    if (localIds.has(t.id)) continue;
    if (!t.is_self && !names.has(t.name.toLowerCase())) continue;
    const counts = await Promise.all(
      ["folders", "docs", "notes"].map((table) =>
        db.from(table).select("id", { count: "exact", head: true }).eq("theme_id", t.id),
      ),
    );
    if (counts.some((c) => (c.count ?? 0) > 0)) {
      fail(`The online theme "${t.name}" already has things in it and clashes with yours. Nothing was copied.`);
    }
    await db.from("connections").delete().eq("a_kind", "theme").eq("a_id", t.id);
    await db.from("connections").delete().eq("b_kind", "theme").eq("b_id", t.id);
    const { error: delError } = await db.from("themes").delete().eq("id", t.id);
    if (delError) fail(`Could not remove the empty online theme "${t.name}": ${delError.message}`);
    console.log(`  removed empty online theme "${t.name}"`);
  }
}
await put("themes", themes);
await put("folders", folders);
await put("docs", docs);
await put("doc_images", images);
await put("notes", notes);
await put("annotations", annotations);
await put("days", days, "owner_id,day");
await put("connections", connections);
if (dry) process.stdout.write(JSON.stringify(dump));
else console.log("\nDone. Your local data is unchanged.");
