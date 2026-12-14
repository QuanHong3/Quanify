---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: []
---

# Today

Scope: the owner's Today screen (route `/`). Mode: Operate. Single user, phone-first, used each morning and through the day.

Job: wake as a new player, look back at recent days, choose today's direction, capture notes into fields fast. Past days are sealed (read-only); later thoughts are added as dated annotations.

Constraints: never advises or suggests connections; only open questions. No streaks, points, counts-as-reward. Private side, behind the owner password.

## Direction contract

THESIS: Today is a body in space you return to each morning; your fields are its moons. Refuses the category default of a white journal list with a date header.

OWN-WORLD: Deep space ground (near-black with a cold blue-green cast), fine 1px chart lines, wide-tracked capital labels beside small diamond markers, each field its own planet hue (ochre, rust, sea-blue, pale moon, violet, moss). Standard inputs and buttons restyled in the chart's line language.

STORY: Owner opens the app, sees today's date and the question "Where will you move today?", glances at the last few sealed days, writes a direction, captures notes that appear as moons on today's orbit.

FIRST VIEWPORT: Top bar (wordmark, lock). Date as the large heading; the direction question and its input directly under it; today's orbit chart beside (desktop) or below (phone) with captured notes as coloured nodes and tracked-caps labels; the capture form is the primary action, reachable in the first viewport on desktop and one thumb-scroll on phone.

FORM: pinned by the owner. seed: none (pinned) — "I like the black space"; "the first picture of warframe is like the big concepts, then when you click into one concept, it expands and show the smaller segment inside".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Revision 2026-12-14 (owner: "doesn't feel like a journaling place", goals unclear)

Today is now one page for the day. Head: date, then "Heading toward" the owner's journeys with each one's next unticked step (links to the journey). Main column (max 720px): "Where will you move today?" as one line (kept on Enter/blur), the day's journal page (full editor, made on first save, stored as a Journal doc), then "What did today show you?" (kept on blur). Side column: "What did you learn?" capture (the one starlight action) and the orbit of what was kept today. Journal pages of past days open from Days with no file tools (no File/Lesson, sharing, move, connections, delete).
