-- Quanify v1 schema. Single owner: the server talks to these tables with the
-- service-role key after the owner password check, so row-level security is
-- enabled with no public policies (nothing is readable with the anon key).
-- Adding real accounts later means adding an owner_id column and policies.

create extension if not exists "pgcrypto";

create table fields (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color_index integer not null,
  created_at timestamptz not null default now()
);
create unique index fields_name_lower on fields (lower(name));

create table notes (
  id uuid primary key default gen_random_uuid(),
  field_id uuid not null references fields (id),
  day date not null,
  body text not null check (char_length(body) between 1 and 4000),
  shared boolean not null default false,
  created_at timestamptz not null default now()
);
create index notes_day on notes (day desc, created_at desc);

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
  updated_at timestamptz
);

alter table fields enable row level security;
alter table notes enable row level security;
alter table annotations enable row level security;
alter table days enable row level security;
