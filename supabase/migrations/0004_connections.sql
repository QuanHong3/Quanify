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
