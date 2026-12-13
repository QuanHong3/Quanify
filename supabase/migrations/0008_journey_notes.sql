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
