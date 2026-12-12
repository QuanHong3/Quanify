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
