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
