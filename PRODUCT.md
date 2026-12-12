# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Mobile-friendly and installable to the home screen (PWA). Not a native app.

## Stack

Delegated: Next.js (App Router, TypeScript) with Supabase (Postgres, auth, row-level security) hosted on Vercel. Chosen because it gives a real database for notes, principles and links, installable PWA support, and auth and payments ready to switch on later without a rewrite. Accounts are live since 2026-12-12 (username + password, own scrypt hashing, every row scoped by owner_id); payments are not built. No hosting constraint was given. Payment provider is open: Stripe is unavailable in Vietnam (the owner's country), so any future payment flow must use a provider that works there.

## Users

- **Primary: wwan, the owner.** A very curious person who learns in random directions (philosophy, mental health, day trading, logistics and more) and is easily distracted. Today they scroll Instagram for life advice; consuming drains them, while creating empties them in a good way. They use Quanify daily to capture what they learn, connect it, and sit with themselves.
- **Account holders (since 2026-12-12).** Anyone can sign up with a username and password (email optional) and get their own private space: an empty map with their own centre planet, which they name first. They may be first-timers who have never seen Quanify; the first-run flow must teach by asking, not by tutorials. wwan stays the main user and the product is still designed around their ritual.
- **Secondary: visitors.** Anyone with the public URL. They can look around wwan's own map read-only (the showcase) and read the Gallery. They only read what the owner chose to share. Quanify is also a showcase project for wwan, so visitors may be evaluating the work itself.

## Product Purpose

A place that helps wwan find out who they are, and grounds them in it: in who they are AND in where they are going (goals). wwan named both on 2026-12-12; goals are not built yet (see Operating Context). It does this by being a place to create in, not consume from: it replaces scrolling for advice with capturing, connecting and reflecting on their own knowledge, principles and values. Success means wwan opens Quanify instead of Instagram, making connections feels joyful, and returning to it leaves them more settled in who they are, not more scattered.

Underlying idea: each day you are a new player borrowing the body for one day, so you play today fully without carrying the past. Focus is on what can be acted on now (agami karma), lived without attachment. "Instrument of god" means align with yourself and move.

## Positioning

A knowledge space that never tells you anything. It holds your own notes and principles, shows them as one connected map of everything you know, and only asks open, unbiased questions. No feed, no advice, no suggested connections, no scores.

## Operating Context

Structure:
- **Today:** the daily ritual. Morning: read what you have been building, then answer "Where will you move today?". During the day: capture notes into a theme. Evening: reflect on what the day showed. Today's notes seal when the day ends; later thoughts are added as dated annotations.
- **Library and Map:** main themes ("chapters", drawn as planets) hold folders, folders inside folders, and files written at length. Any file can be marked as a lesson. Library files stay editable, so everything learned in the past can be added and refined. The map is the Library's front door: tap a planet to open it and start adding (structure chosen by wwan on 2026-12-02, after the Warframe star chart).
- **Days (archive):** every past day, sealed and readable, one month at a time.
- **Journeys (planned, wwan 2026-12-12):** a goal drawn as the end star of a constellation; the owner draws steps backwards from the goal toward now (several routes allowed), each step a star with a checkbox that lights when done. Planned link: the morning direction on Today can be the next star of a journey. No percentages or progress rings.

Honest gap (2026-12-12): the map today is a tree (theme → folder → file) drawn as a solar system; it is not yet a mind map of connected ideas. Connections exist but are secondary.

Knowledge model: **Files** and **lessons** live in themes and folders. **Notes** captured on Today belong to a theme and carry the owner's own annotations. Lines the owner draws between lessons across themes (principles applied elsewhere) are planned, not built yet. Example: the day-trading principle "think first about how much I'll risk losing" applied to logistics decisions.

## Capabilities and Constraints

- The site never gives advice or suggests connections. It only asks open, non-leading questions (a Socratic mirror). Every question can be skipped or flagged.
- In the values space, the site may ask a question when a pattern appears; it does not name the value for the owner.
- Everything is private by default. Each item has its own "share to Gallery" control.
- The Gallery is public (anyone with the URL). No likes, view counts, comments-as-metrics or feed.
- No points, streaks or likes anywhere.
- Accounts (wwan, 2026-12-12): username + password, email optional. Without an email a lost password cannot be recovered, and the sign-up form says so plainly and asks for a tick. No email reset flow yet; bot protection is a honeypot and delay only. Only wwan's space is public (the showcase); other accounts' spaces are private. No payments.
- v1 scope: quick capture, a simple but smooth zoomable map, and the Center. Mobile-friendly and installable. Map polish comes after real notes exist.
- wwan is the main user; design decisions start from their daily ritual. Selling it as a local app remains a loose idea only.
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
