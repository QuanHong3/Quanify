---
name: Quanify
description: A personal space to find out who you are, and stand on it.
colors:
  void: "#060a0c"
  void-raised: "#0b1215"
  void-sunk: "#04070a"
  line: "rgba(160, 196, 202, 0.16)"
  line-strong: "rgba(160, 196, 202, 0.34)"
  ink: "#e4ebeb"
  ink-2: "#a3b4b6"
  ink-3: "#7a8d90"
  starlight: "#f1c47e"
  starlight-hover: "#f6d39b"
  starlight-ink: "#1a1206"
  nebula: "rgba(40, 70, 78, 0.28)"
  danger: "#f08a7a"
  quan-sky: "#9fd6f2"
  theme-0-aqua: "#6cc3b0"
  theme-1-rust: "#d6765a"
  theme-2-sea: "#63a8cc"
  theme-3-moon: "#cfc9bc"
  theme-4-violet: "#a28ddb"
  theme-5-moss: "#84b47e"
  theme-6-rose: "#d98ea5"
  theme-7-sand: "#bfa77c"
typography:
  display:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "clamp(2.1rem, 1.5rem + 3vw, 3.6rem)"
    fontWeight: 300
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  question:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "clamp(1.35rem, 1.1rem + 1.2vw, 1.75rem)"
    fontWeight: 300
    lineHeight: 1.25
  body:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
  title:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "clamp(2rem, 1.5rem + 2.6vw, 3.2rem)"
    fontWeight: 300
    lineHeight: 1.05
  small:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "0.88rem"
    fontWeight: 400
  chart-caps:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "0.76rem"
    fontWeight: 500
    letterSpacing: "0.22em"
rounded:
  hairline: "2px"
  pill: "999px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
  s-7: "48px"
  s-8: "72px"
components:
  button-primary:
    backgroundColor: "{colors.starlight}"
    textColor: "{colors.starlight-ink}"
    typography: "{typography.chart-caps}"
    rounded: "{rounded.hairline}"
    padding: "0 24px"
    height: "44px"
  button-line:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.chart-caps}"
    rounded: "{rounded.hairline}"
    padding: "0 24px"
    height: "44px"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.chart-caps}"
    padding: "0 12px"
    height: "44px"
  input:
    backgroundColor: "{colors.void-sunk}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.hairline}"
    padding: "12px 16px"
  chip-theme:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "40px"
---

# Design System: Quanify

## Overview

**Creative North Star: "A chart of your own sky"**

Quanify lives in deep black space, the owner's own choice, drawn from the star-chart navigation of space games they love: big bodies first, a closer view inside each. Every screen is a chart. Fine 1px lines, dotted far rings and cross-hairs give structure; small diamond markers with wide-tracked capital labels name things; each theme of knowledge is a body with its own hue. Nothing glows for decoration. Warmth comes from one light only, starlight amber, kept for the primary action, focus and selection.

The interface is a working tool first (Operate): standard controls, clear states, generous reading width for the owner's own words. The world contributes type, palette, density and one signature move, the orbit, and never the navigation model.

**Key Characteristics:**
- Near-black ground with a cold blue-green cast and a faint fixed star field.
- Chart language: hairline borders, dotted rings, diamond markers, tracked capitals.
- Themes are coloured bodies; colour always means "which theme", never decoration.
- One warm light (starlight) for the single primary action on a screen.

## Colors

### Primary
- **Starlight** (`#f1c47e`): the primary action (Capture, Open my space), focus outlines, caret, text selection. Never a theme colour, never decoration.

### Neutral
- **Void** (`#060a0c`): page ground. **Void raised** (`#0b1215`): the capture panel. **Void sunk** (`#04070a`): inside inputs.
- **Line** / **Line strong**: chart lines, dividers, input borders.
- **Ink** (`#e4ebeb`) for the owner's words and headings; **Ink 2** (`#a3b4b6`) for secondary text and labels; **Ink 3** (`#7a8d90`) for timestamps and quiet notes (all ≥4.5:1 on void).

### Theme hues
Eight planet hues, `--theme-0` to `--theme-7`, assigned to fields in creation order by `Theme.colorIndex` and cycled. A field keeps its hue for life.

### Named Rules
**The One Light Rule.** Starlight appears once per screen as the primary action, plus focus and selection. A second amber element is a defect.
**The Colour Means Theme Rule.** A hue on a marker, label or chip always identifies a field. Never use field hues for status or ornament.

## Typography

One family, **Jost** (self-hosted variable font, latin + latin-ext), in light 300 for display and questions, regular 400 for body, medium 500 for chart capitals.

### Hierarchy
- **Display** (300, clamp 2.1–3.6rem): the day, e.g. "Wednesday, 2 December".
- **Question** (300, clamp 1.35–1.75rem): the open questions the site asks ("Where will you move today?", "What did you learn?").
- **Body** (400, 17px/1.55, max ~68ch): notes and later thoughts.
- **Title** (300, clamp 2–3.2rem): a theme, folder or page name (Map, Gallery, a theme).
- **Small** (400, 0.88rem, `--fs-small`): timestamps, counts, status lines.
- **Chart caps** (500, 0.76rem, `--fs-caps`, 0.22em tracking, uppercase): section headings, theme names beside markers, buttons, breadcrumbs, the wordmark (0.32em).
- **Chart labels inside SVG** are sized in viewBox units (11–40px) so they scale with the chart; at phone width they step up so they stay readable.

### Named Rules
**The Questions Are Big Rule.** The site's questions are set larger than anything except the date: the product only asks, so asking carries the weight.

## Layout

Phone-first single column with a 16px gutter. At ≥900px: the day block and orbit side by side (1fr / 1fr), then capture (5fr, sticky) beside the notes (7fr). Max content width 1180px. Spacing scale 4–72px; more space above section headings than below.

## Elevation & Depth

Flat. Depth comes from the ground stepping (void sunk → void → void raised) and hairline borders, not shadows. Bodies in the orbit get a soft radial shading as planets; nothing else is shaded.

## Shapes

Hairline 2px corners on buttons, inputs and panels; full pills only for field chips; diamonds (rotated squares) as the only marker shape.

## Components

### Buttons
- **Primary**: starlight fill, dark ink, chart caps, 44px tall. One per screen.
- **Line**: transparent with a line-strong border; hover lifts the border to ink 2.
- **Quiet**: no border until hover; for Lock, Gallery, Cancel, "Add a later thought".

### Chips
Theme chips: pill, line-strong border, a diamond in the field hue before the name. Selected: border and 14% tint in the field hue.

### Inputs / Themes
Void-sunk fill, line-strong border, starlight border and caret on focus. Placeholders are invitations, not instructions.

### Navigation
A thin top bar: diamond + QUANIFY wordmark left, quiet buttons right, hairline under.

### Map: system view (signature)
A solar system on a 1200x860 stage that zooms out (labels keep their size) as more orbits are added, drawn by the owner's request after a space-game star chart (structure and feel only, all art original):
- **QUAN** in the centre: a blue, watery planet (ocean gradient, noise shallows, clouds, thin atmosphere). It is a link like every planet: it opens the self theme "Quan" (the owner's notes about themself; first chip on Today, first row in the theme list, hue `--quan`). It can't be dragged; labelled QUAN in quan-sky (`#9fd6f2`) chart caps. The one place blue appears that is not a theme hue.
- **Theme planets**, one per orbit: the n-th theme (creation order) sits alone on orbit 180 + 48n, turned a golden angle from the one before. Orbits are tilted (ellipses 0.7 as tall as wide), dotted, and each planet has a hairline in its hue tying it to the centre. Labels sit on the outer side: above planets in the upper half, below in the lower half.
- **Size shows investment:** words written in the theme plus 25 per note, file or lesson. Sizes are relative to the theme with the most, inside a fixed range: radius 16 (empty) to 46 (the most), always smaller than QUAN (64); area grows evenly across the range. No numbers are shown.
- **Surfaces** are generated from noise seeded by the theme id: bands, rock, storm or ice, some ringed. Same planet every visit, never copied art. On a theme's page, "Change this planet's look" lets the owner pick the pattern or upload their own picture (cropped square and shrunk to 384px in the browser, served from /planet/[id], private).
- **Background:** a seeded star field (a few stars twinkle), a faint teal nebula, chart lines through the centre and two far rings, all fading out toward the edges.
- **Placement:** new themes take default slots in creation order, so adding to a theme never moves it. The owner drags planets anywhere (pointer or touch; arrow keys on a focused planet) and the position is saved. Planets can't sit on the centre planet.
- **Hover / focus shine:** a soft light in the planet's own hue, a thin halo ring, brighter surface and a 6% lift. Focus uses the starlight halo. (The owner asked for the shine; it is the only glow in the product.)
- **Opening (1.25s):** the planet pulses and three light rings in its hue push out from it; after 220ms the camera dives into it (1s ease-in-out) while everything else fades; the view fills with a wash of its colour, and the theme page starts from that wash, then its rings draw themselves and its nodes unfold out from the centre. Instant with reduced motion (the OS setting).
- On phones the chart keeps a 720px minimum width and scrolls sideways inside itself, starting centred on QUAN; labels step up so they stay readable.
A plain list of themes with counts sits under the chart.

### Map: a theme opened (signature)
The theme planet in the centre; its folders as small ringed bodies on the inner ring; its files (diamonds) and lessons (four-point stars outlined in ink) on the outer ring; notes captured on Today as dust on a dotted far ring. Every node is a link. When a theme or folder opens, its nodes unfold out from the centre (760ms, staggered 35ms, ease-out; instant with reduced motion).

### Editor
A "Show to visitors" switch in the toolbar (off by default) publishes the file to the public Gallery; it saves with autosave.

### Visitors
Visitors (no password) can open the Map, every planet, QUAN and file pages read-only: no drag, no forms, no Today. A file's title is always visible; its writing is replaced by neutral stand-in text under a 7px blur (the real words are never sent) until the owner turns on "Show to visitors", which also lists it in the Gallery. Notes captured on Today stay private. Every server action checks for the owner.

### Gallery
Public reading page: header with the wordmark, then shared files newest first, each with its theme (diamond in hue), kind and date in chart caps, a light title and the body at 1.05rem/1.7, max 68ch. The owner sees a note that this is the visitors' view and a "Back to your space" link.

Autosaves about a second after typing stops, when the tab is hidden and when leaving the page; it never asks before leaving. A sticky toolbar (File / Lesson switch, save status, Save), a large light title on a hairline, and an open writing area with no box, 1.08rem/1.7, max 70ch. Ctrl/Cmd+S saves at once.

### Today orbit (signature)
An SVG chart: today as a shaded body labelled TODAY and the day number, one ring, dotted far ring and cross-hairs. Each note captured today is a diamond moon on the ring in its field hue, joined to the body by a hairline spoke, labelled with the field name in chart caps (labels hidden past 8 notes). A newly captured note travels out from the body to its place (900ms, ease-out, off with reduced motion).

## Do's and Don'ts

### Do:
- Do keep every screen in black space with chart lines and diamond markers.
- Do use the type tokens (`--fs-caps`, `--fs-small`) instead of new in-between sizes.
- Do give each field its hue and keep it.
- Do phrase the site's own copy as open questions.

### Don't:
- Don't add glow, neon edges or glass; the space is quiet. The one exception is the planet shine on the Map, which the owner asked for.
- Don't put a small label above a heading (no eyebrows or kickers).
- Don't use streaks, scores, counts-as-reward or progress rings.
- Don't copy art, planets or lettering from the games or films that inspired the world.
