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
