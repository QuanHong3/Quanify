# Quanify

A personal space to find out who you are, and stand on it. See [PRODUCT.md](PRODUCT.md) for what it is and [DESIGN.md](DESIGN.md) for how it looks.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then set OWNER_PASSWORD and SESSION_SECRET
npm run dev
```

Open http://localhost:3000 and enter your owner password. Without Supabase settings, notes are saved to `.data/quanify.json` on your machine (development only).

## Checks

```bash
npm test          # unit tests
npm run typecheck
npm run lint
npm run build
```

## How it's put together

- `app/` pages: Today (`/`, private), Unlock (`/unlock`), Gallery (`/gallery`, public).
- `middleware.ts` keeps everything except Unlock and Gallery behind the owner password.
- `lib/domain` is the data model and day logic (days follow `OWNER_TIME_ZONE`; past days are sealed).
- `lib/data` is the storage boundary: one `Repository` interface, a local file store for development and a Supabase store for production. Pages never talk to a database directly.
- `lib/auth` is the owner session (signed cookie). Real accounts can replace it later without touching the pages.
- `supabase/migrations` holds the database schema.

## Deploying (Vercel + Supabase)

1. Create a Supabase project and run `supabase/migrations/0001_init.sql` in its SQL editor.
2. Import this repository into Vercel.
3. In Vercel, add the environment variables from `.env.example`: `OWNER_PASSWORD`, `SESSION_SECRET`, `OWNER_TIME_ZONE`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API).
