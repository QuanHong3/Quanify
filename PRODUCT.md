# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Mobile-friendly and installable to the home screen (PWA). Not a native app.

## Stack

Delegated: Next.js (App Router, TypeScript) with Supabase (Postgres, auth, row-level security) hosted on Vercel. Chosen because it gives a real database for notes, principles and links, installable PWA support, and auth and payments ready to switch on later without a rewrite. Login and payments are not part of v1. No hosting constraint was given. Payment provider is open: Stripe is unavailable in Vietnam (the owner's country), so any future payment flow must use a provider that works there.

## Users

- **Primary: wwan, the owner.** A very curious person who learns in random directions (philosophy, mental health, day trading, logistics and more) and is easily distracted. Today they scroll Instagram for life advice; consuming drains them, while creating empties them in a good way. They use Quanify daily to capture what they learn, connect it, and sit with themselves.
- **Secondary: Gallery visitors.** Anyone with the public URL or a shared link. They only read what the owner chose to share. Quanify is also a showcase project for wwan, so visitors may be evaluating the work itself.

## Product Purpose

A place that helps wwan find out who they are, and grounds them in it. It does this by being a place to create in, not consume from: it replaces scrolling for advice with capturing, connecting and reflecting on their own knowledge, principles and values. Success means wwan opens Quanify instead of Instagram, making connections feels joyful, and returning to it leaves them more settled in who they are, not more scattered.

Underlying idea: each day you are a new player borrowing the body for one day, so you play today fully without carrying the past. Focus is on what can be acted on now (agami karma), lived without attachment. "Instrument of god" means align with yourself and move.

## Positioning

A knowledge space that never tells you anything. It holds your own notes and principles, shows them as one connected map of everything you know, and only asks open, unbiased questions. No feed, no advice, no suggested connections, no scores.

## Operating Context

Structure:
- **Today:** the current day, played fully.
- **Inventory:** accumulated knowledge, skills and lessons.
- **Archive:** past days, sealed. Sealed means they can't be edited, but they stay readable.

Daily ritual (confirmed by wwan 2026-12-02): waking up is a new self. That self reads through past notes, sees what has been built so far, and decides which direction to move today. Each day starts fresh, but values and principles carry over and are the ground that keeps the owner steady.

Pillars:
1. **Mind Matrix:** an interactive, freely zoomable map of all knowledge, connected, showing how unique the owner is.
2. **The Center:** a space to sit with yourself and wander about who you are. Includes a decision mode (enter a hard decision, see what was learned about deciding, sit with it, later record the outcome) and a values space (values discovered rather than declared, kept as drafts, versions archived).
3. **Gallery:** public sharing of what was learned.

Knowledge model: **Notes** live in a field and carry the owner's own annotations. **Principles** sit within a field or across fields, linked by lines the owner draws. Example: the day-trading principle "think first about how much I'll risk losing" applied to logistics decisions.

## Capabilities and Constraints

- The site never gives advice or suggests connections. It only asks open, non-leading questions (a Socratic mirror). Every question can be skipped or flagged.
- In the values space, the site may ask a question when a pattern appears; it does not name the value for the owner.
- Everything is private by default. Each item has its own "share to Gallery" control.
- The Gallery is public (anyone with the URL). No likes, view counts, comments-as-metrics or feed.
- No points, streaks or likes anywhere.
- v1 is a showcase first: no user login system and no payments (wwan, 2026-12-02). The code foundation must still be strong and modular so login, payments and new features can be added later without a rewrite. Private notes are protected by a single owner password (no sign-up, no accounts), chosen by wwan 2026-12-02; visitors see only the Gallery. This lock should later grow into real login without a rewrite.
- v1 scope: quick capture, a simple but smooth zoomable map, and the Center. Mobile-friendly and installable. Map polish comes after real notes exist.
- Single user: wwan is the only user. Other ideas (opening it to others as a self-discovery center, or selling it as a local app) are loose ideas only and must not shape design or scope.
- Undecided: what (if anything) would be paid for; which payment provider.

## Brand Commitments

- Name: **Quanify**.
- Voice: asks, never tells. Questions are open and unbiased.
- Possible theme idea, ON HOLD until wwan returns to it: the spirit of "here we go again" (pain is part of growth; doing what's aligned feels uncomfortable, but you walk in anyway). If used, it must be original art or wording, never the game screenshot it came from.

## Evidence on Hand

None yet: no real notes, principles, or Gallery items exist. Future work must not fabricate notes, testimonials, user counts or usage stats; use clearly labelled sample content only where a layout needs it.

## Product Principles

1. **Find yourself, then stand on it.** Every feature should either help wwan discover who they are or bring them back to it. A feature that only stores or displays fails this test.
2. **Create, don't consume.** Every screen should invite making something, not reading an endless stream.
3. **Mirror, not mentor.** Quanify reflects the owner back through questions and never steers.
4. **Today is the game.** The present day is the main stage; the past is sealed archive, not a scoreboard.
5. **Private first, shared by choice.** Nothing leaves the owner's space unless they share that item.
6. **Connections are the joy.** Drawing a line between two ideas should be the most satisfying act in the product.

## Language

English at launch. Vietnamese planned as a later option, so copy should not be hard-coded in a way that blocks translation.
