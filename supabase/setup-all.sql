-- Quanify: the whole database setup in one file.
-- Paste all of it into Supabase > SQL Editor > New query, then press Run. Run it once, on an empty project.

-- ===== 0001_init.sql =====
-- Quanify v1 schema. Single owner: the server talks to these tables with the
-- service-role key after the owner password check, so row-level security is
-- enabled with no public policies (nothing is readable with the anon key).
-- Adding real accounts later means adding an owner_id column and policies.

create extension if not exists "pgcrypto";

-- Main themes: the planets on the map.
create table themes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  color_index integer not null,
  created_at timestamptz not null default now()
);
create unique index themes_name_lower on themes (lower(name));

-- Library: folders nest inside a theme or inside another folder.
create table folders (
  id uuid primary key default gen_random_uuid(),
  theme_id uuid not null references themes (id) on delete cascade,
  parent_id uuid references folders (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create index folders_theme on folders (theme_id);

-- Library files. Editable at any time.
create table docs (
  id uuid primary key default gen_random_uuid(),
  theme_id uuid not null references themes (id) on delete cascade,
  folder_id uuid references folders (id) on delete restrict,
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 100000),
  kind text not null default 'note' check (kind in ('note', 'lesson')),
  shared boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index docs_theme on docs (theme_id);

-- Today: notes captured during a day. Sealed once the day has passed.
create table notes (
  id uuid primary key default gen_random_uuid(),
  theme_id uuid not null references themes (id),
  day date not null,
  body text not null check (char_length(body) between 1 and 4000),
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index notes_day on notes (day desc, created_at desc);
create index notes_theme on notes (theme_id);

-- Append-only: later thoughts on a note. Never updated or deleted by the app.
create table annotations (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references notes (id) on delete cascade,
  day date not null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index annotations_note on annotations (note_id, created_at);

create table days (
  day date primary key,
  direction text check (direction is null or char_length(direction) <= 280),
  reflection text check (reflection is null or char_length(reflection) <= 4000),
  updated_at timestamptz
);

alter table themes enable row level security;
alter table folders enable row level security;
alter table docs enable row level security;
alter table notes enable row level security;
alter table annotations enable row level security;
alter table days enable row level security;

-- ===== 0002_theme_planet.sql =====
-- How each theme's planet sits and looks on the map.
-- pos_x / pos_y: where the owner dragged it, as an offset from the centre planet (null until moved).
-- surface: a chosen pattern (null lets the theme id pick one).
-- image: an uploaded picture as a small data URL; image_stamp changes with every upload.
alter table themes
  add column pos_x real,
  add column pos_y real,
  add column surface text check (surface in ('bands', 'rock', 'storm', 'ice')),
  add column image text check (image is null or char_length(image) < 600000),
  add column image_stamp timestamptz;

-- The self theme behind the centre planet (QUAN). At most one.
alter table themes add column is_self boolean not null default false;
create unique index themes_one_self on themes (is_self) where is_self;

-- ===== 0003_place_descriptions.sql =====
-- A short description the owner writes about a theme or a folder.
-- Visitors can read it, like the names.
alter table themes
  add column description text check (description is null or char_length(description) <= 280);

alter table folders
  add column description text check (description is null or char_length(description) <= 280);

-- ===== 0004_connections.sql =====
-- Lines the owner draws between two things in the Library: themes, folders or files.
-- Undirected; the app keeps one row per pair and removes rows when an end is deleted.
create table connections (
  id uuid primary key default gen_random_uuid(),
  a_kind text not null check (a_kind in ('theme', 'folder', 'doc')),
  a_id uuid not null,
  b_kind text not null check (b_kind in ('theme', 'folder', 'doc')),
  b_id uuid not null,
  created_at timestamptz not null default now(),
  check (not (a_kind = b_kind and a_id = b_id))
);
create index connections_a on connections (a_kind, a_id);
create index connections_b on connections (b_kind, b_id);

alter table connections enable row level security;

-- ===== 0005_doc_images.sql =====
-- Pictures pasted or dropped into a file, served from /doc/<doc>/image/<id>.
-- Stored as small (already shrunk) data URLs; they go with their file.
create table doc_images (
  id uuid primary key default gen_random_uuid(),
  doc_id uuid not null references docs (id) on delete cascade,
  data_url text not null check (char_length(data_url) <= 3000000),
  created_at timestamptz not null default now()
);
create index doc_images_doc on doc_images (doc_id);

alter table doc_images enable row level security;

-- File writing is now formatted (HTML), which takes more room than plain text.
alter table docs drop constraint if exists docs_body_check;
alter table docs add constraint docs_body_check check (char_length(body) <= 400000);

-- ===== 0006_accounts.sql =====
-- Accounts: anyone can sign up for a space of their own.
-- Every row of every table now belongs to one account (owner_id). The server
-- still talks to the database with the service-role key only, and filters by
-- owner_id on every query (lib/data/scoped-client.ts); row-level security stays
-- on with no public policies, so the public key can read nothing.

create table accounts (
  id uuid primary key default gen_random_uuid(),
  -- null only for the original space until its owner claims it
  username text check (username is null or username ~ '^[A-Za-z0-9_.-]{3,30}$'),
  password_hash text,
  email text check (email is null or char_length(email) <= 254),
  -- the space visitors see when they aren't signed in (at most one)
  is_showcase boolean not null default false,
  created_at timestamptz not null default now(),
  check ((username is null) = (password_hash is null))
);
create unique index accounts_username on accounts (lower(username));
create unique index accounts_one_showcase on accounts (is_showcase) where is_showcase;
alter table accounts enable row level security;

-- Everything that exists so far is the original owner's: it goes to an
-- unclaimed showcase account, which they claim once with the old password.
insert into accounts (is_showcase) values (true);

do $$
declare
  t text;
  showcase uuid := (select id from accounts where is_showcase);
begin
  foreach t in array array['themes', 'folders', 'docs', 'notes', 'annotations', 'days', 'connections', 'doc_images'] loop
    execute format('alter table %I add column owner_id uuid references accounts (id) on delete cascade', t);
    execute format('update %I set owner_id = %L', t, showcase);
    execute format('alter table %I alter column owner_id set not null', t);
    execute format('create index %I on %I (owner_id)', t || '_owner', t);
  end loop;
end $$;

-- Names and the centre planet are unique per account, not across the site.
drop index themes_name_lower;
create unique index themes_name_lower on themes (owner_id, lower(name));
drop index themes_one_self;
create unique index themes_one_self on themes (owner_id) where is_self;

-- One row per account per day.
alter table days drop constraint days_pkey;
alter table days add primary key (owner_id, day);

grant all on accounts to service_role;

-- ===== 0007_journeys.sql =====
-- Journeys: a goal, and the steps drawn backwards from it toward now.
-- Each step leads to one later step, or straight to the goal (leads_to null),
-- so a journey is a tree that converges on its goal.

create table journeys (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references accounts (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now()
);
create index journeys_owner on journeys (owner_id);

create table journey_steps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references accounts (id) on delete cascade,
  journey_id uuid not null references journeys (id) on delete cascade,
  leads_to uuid references journey_steps (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index journey_steps_owner on journey_steps (owner_id);
create index journey_steps_journey on journey_steps (journey_id);

alter table journeys enable row level security;
alter table journey_steps enable row level security;

grant all on journeys to service_role;
grant all on journey_steps to service_role;

-- ===== 0008_journey_notes.sql =====
-- Lessons learned along a journey: free notes, optionally about one step.

create table journey_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references accounts (id) on delete cascade,
  journey_id uuid not null references journeys (id) on delete cascade,
  step_id uuid references journey_steps (id) on delete set null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index journey_notes_owner on journey_notes (owner_id);
create index journey_notes_journey on journey_notes (journey_id);

alter table journey_notes enable row level security;
grant all on journey_notes to service_role;

-- ===== access for the server =====
-- The site's server uses the service-role key. Give only that role access, so
-- this works even when "Grant API access to new tables automatically" is off.
-- The public (anon) key gets nothing.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
