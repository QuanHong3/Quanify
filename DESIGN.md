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
  starlight-ink: "#1a1206"
  danger: "#f08a7a"
  field-0-aqua: "#6cc3b0"
  field-1-rust: "#d6765a"
  field-2-sea: "#63a8cc"
  field-3-moon: "#cfc9bc"
  field-4-violet: "#a28ddb"
  field-5-moss: "#84b47e"
  field-6-rose: "#d98ea5"
  field-7-sand: "#bfa77c"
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
  chart-caps:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "0.74rem"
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
  chip-field:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "40px"
---

# Design System: Quanify

## Overview

**Creative North Star: "A chart of your own sky"**

Quanify lives in deep black space, the owner's own choice, drawn from the star-chart navigation of space games they love: big bodies first, a closer view inside each. Every screen is a chart. Fine 1px lines, dotted far rings and cross-hairs give structure; small diamond markers with wide-tracked capital labels name things; each field of knowledge is a body with its own hue. Nothing glows for decoration. Warmth comes from one light only, starlight amber, kept for the primary action, focus and selection.

The interface is a working tool first (Operate): standard controls, clear states, generous reading width for the owner's own words. The world contributes type, palette, density and one signature move, the orbit, and never the navigation model.

**Key Characteristics:**
- Near-black ground with a cold blue-green cast and a faint fixed star field.
- Chart language: hairline borders, dotted rings, diamond markers, tracked capitals.
- Fields are coloured bodies; colour always means "which field", never decoration.
- One warm light (starlight) for the single primary action on a screen.

## Colors

### Primary
- **Starlight** (`#f1c47e`): the primary action (Capture, Open my space), focus outlines, caret, text selection. Never a field colour, never decoration.

### Neutral
- **Void** (`#060a0c`): page ground. **Void raised** (`#0b1215`): the capture panel. **Void sunk** (`#04070a`): inside inputs.
- **Line** / **Line strong**: chart lines, dividers, input borders.
- **Ink** (`#e4ebeb`) for the owner's words and headings; **Ink 2** (`#a3b4b6`) for secondary text and labels; **Ink 3** (`#7a8d90`) for timestamps and quiet notes (all ≥4.5:1 on void).

### Field hues
Eight planet hues, `--field-0` to `--field-7`, assigned to fields in creation order by `Field.colorIndex` and cycled. A field keeps its hue for life.

### Named Rules
**The One Light Rule.** Starlight appears once per screen as the primary action, plus focus and selection. A second amber element is a defect.
**The Colour Means Field Rule.** A hue on a marker, label or chip always identifies a field. Never use field hues for status or ornament.

## Typography

One family, **Jost** (self-hosted variable font, latin + latin-ext), in light 300 for display and questions, regular 400 for body, medium 500 for chart capitals.

### Hierarchy
- **Display** (300, clamp 2.1–3.6rem): the day, e.g. "Wednesday, 2 December".
- **Question** (300, clamp 1.35–1.75rem): the open questions the site asks ("Where will you move today?", "What did you learn?").
- **Body** (400, 17px/1.55, max ~68ch): notes and later thoughts.
- **Chart caps** (500, 0.74rem, 0.22em tracking, uppercase): section headings, field names beside markers, buttons, the wordmark (0.32em).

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
Field chips: pill, line-strong border, a diamond in the field hue before the name. Selected: border and 14% tint in the field hue.

### Inputs / Fields
Void-sunk fill, line-strong border, starlight border and caret on focus. Placeholders are invitations, not instructions.

### Navigation
A thin top bar: diamond + QUANIFY wordmark left, quiet buttons right, hairline under.

### Today orbit (signature)
An SVG chart: today as a shaded body labelled TODAY and the day number, one ring, dotted far ring and cross-hairs. Each note captured today is a diamond moon on the ring in its field hue, joined to the body by a hairline spoke, labelled with the field name in chart caps (labels hidden past 8 notes). A newly captured note travels out from the body to its place (900ms, ease-out, off with reduced motion).

## Do's and Don'ts

### Do:
- Do keep every screen in black space with chart lines and diamond markers.
- Do give each field its hue and keep it.
- Do phrase the site's own copy as open questions.

### Don't:
- Don't add glow, neon edges or glass; the space is quiet.
- Don't put a small label above a heading (no eyebrows or kickers).
- Don't use streaks, scores, counts-as-reward or progress rings.
- Don't copy art, planets or lettering from the games or films that inspired the world.
