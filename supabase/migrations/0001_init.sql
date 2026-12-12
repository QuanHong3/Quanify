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
