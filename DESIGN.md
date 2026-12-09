---
name: Ternix
description: One window for every server you touch, drawn as a railway signal-box control panel.
colors:
  panel: "#17211e"
  plate: "#22302c"
  plate-raised: "#2a3a35"
  rule: "#3a4d46"
  steel: "#6a7d76"
  bone: "#e9e6dc"
  dim: "#a7b3ad"
  amber: "#f0a62a"
  red: "#e2442f"
  red-text: "#ef5a44"
  green: "#59c08a"
  day-panel: "#e7e4da"
  day-plate: "#f2f0e9"
  day-plate-raised: "#dcd8cb"
  day-rule: "#c2bdae"
  day-steel: "#6c7671"
  ink: "#1b2421"
  day-dim: "#4a5651"
  day-amber: "#9a5d00"
  day-red: "#b3301e"
  day-green: "#23764b"
typography:
  display:
    fontFamily: "Big Shoulders Display, B612, sans-serif"
    fontSize: "clamp(2.5rem, 5.4vw, 4.6rem)"
    fontWeight: 800
    lineHeight: 0.96
    letterSpacing: "0.005em"
  headline:
    fontFamily: "Big Shoulders Display, B612, sans-serif"
    fontSize: "clamp(2.5rem, 3.9vw, 3.75rem)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "0.005em"
  title:
    fontFamily: "Big Shoulders Display, B612, sans-serif"
    fontSize: "clamp(1.6rem, 2.4vw, 2.1rem)"
    fontWeight: 700
    lineHeight: 1.05
  body:
    fontFamily: "B612, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  lede:
    fontFamily: "B612, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "B612, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    letterSpacing: "0.09em"
    fontFeature: "\"tnum\" 1"
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.86em"
    fontWeight: 400
rounded:
  plate: "2px"
  lamp: "50%"
spacing:
  xs: "10px"
  sm: "14px"
  md: "22px"
  lg: "48px"
  xl: "72px"
  section: "clamp(88px, 11vw, 148px)"
components:
  lever:
    backgroundColor: "{colors.plate-raised}"
    textColor: "{colors.bone}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    padding: "0 20px"
    height: "48px"
  lever-set:
    backgroundColor: "{colors.bone}"
    textColor: "{colors.panel}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    padding: "0 20px"
    height: "48px"
  lever-small:
    backgroundColor: "{colors.plate-raised}"
    textColor: "{colors.bone}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    padding: "0 14px"
    height: "36px"
  plate:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.bone}"
    rounded: "0"
    padding: "30px 32px 28px"
  destination:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.bone}"
    rounded: "{rounded.plate}"
    padding: "0 14px 0 12px"
    height: "44px"
  destination-hot:
    backgroundColor: "{colors.plate-raised}"
    textColor: "{colors.bone}"
  switch:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.bone}"
    typography: "{typography.label}"
    rounded: "{rounded.plate}"
    padding: "0 12px"
    height: "36px"
  download-plate:
    backgroundColor: "{colors.plate-raised}"
    textColor: "{colors.bone}"
    rounded: "{rounded.plate}"
    padding: "14px"
    width: "226px"
  lamp:
    backgroundColor: "{colors.plate-raised}"
    rounded: "{rounded.lamp}"
    size: "14px"
---

# Design System: Ternix

## Overview

**Creative North Star: "The Signal Box"**

The user's machine is the signal box; every server is a route they set, and Ternix lights it when it is live. Every surface is a piece of an enamelled railway control panel: flat green-black enamel, engraved label plates, lever plates for actions, hairline track lines that bend at 45 degrees, and round indicator lamps whose colour is status and nothing else. The page is a working panel, not a poster of one: routes draw on a real canvas and answer the cursor.

Density is moderate and orderly, like an instrument panel: generous section spacing, tight engraved labels, tabular numerals everywhere a number appears. Track numbers ("T-01") and log-style captions (track, time, route, entry) are the house annotation, not decoration. There are two themes, and they are the same panel: Night is green-black enamel with bone-white set routes; Day is pale enamel under daylight with ink lines. Lamp hues darken in Day so they stay legible on pale enamel.

Confirmed rejections: no glow, no gradients, no glass. Not the category default of a near-black page with a neon accent, a headline-left screenshot-right hero, and three icon cards.

**Key Characteristics:**
- Flat enamel panel with plates set into it by hairlines, not floated by shadow.
- Lamps carry status in four fixed hues; everything else is neutral.
- Engraved uppercase labels with tabular numerals and 0.09em tracking.
- Track lines: steel when idle, bone (Night) or ink (Day) when set, 45-degree bends, butt caps, mitred joints.
- Near-square corners (2px) on every control; only lamps are round.

## Colors

A low-chroma green-black enamel with one neutral highlight (bone or ink) and three saturated lamp hues reserved for status.

### Primary
- **Bone** (night `bone`; day `ink`): the "set" colour. Set routes, the primary lever plate, the "ternix" box, focus outlines, text selection, hover borders. It is the only emphasis colour that is not status.

### Tertiary (status lamps)
- **Lamp Amber** (`amber`; day `day-amber`): needs you. Agent waiting on an approval or answer.
- **Lamp Red** (`red`; day `day-red`): occupied or failed. Use `red-text` for red type on the Night panel; the lamp red is for fills.
- **Lamp Green** (`green`; day `day-green`): clear, finished, connected; also the brand mark's box and the "your OS" download lamp.

### Neutral
- **Enamel Panel** (`panel`; day `day-panel`): page background, header, lightbox.
- **Plate** (`plate`; day `day-plate`): engraved plates, destination rows, the theme switch, screenshot frames.
- **Raised Plate** (`plate-raised`; day `day-plate-raised`): lever plates, download plates, lamp sockets, inline code and kbd, hovered rows.
- **Rule** (`rule`; day `day-rule`): every hairline: borders, plate inner outlines, list dividers, caption rules, panel frame.
- **Steel** (`steel`; day `day-steel`): idle track, lever borders, idle lamp rims, link underlines, scrollbar thumb. Readable as a line (about 3.8:1 on the panel), not for body text.
- **Dim** (`dim`; day `day-dim`): secondary text: ledes, captions, spec values, nav links.

### Named Rules
**The Lamp Rule.** Amber, red and green mean status and only status. Moving or hovered things that are not status (the block marker running down a lit route, a hot destination's lamp) turn bone, never a lamp hue.

**The Same Panel Rule.** Day is the Night panel under daylight, not a different palette. Every token has a Day counterpart in the same role; lamp hues darken until they read on pale enamel.

## Typography

**Display Font:** Big Shoulders Display 700/800 (with B612, sans-serif)
**Body Font:** B612 400/700 (with system-ui, sans-serif)
**Label/Mono Font:** JetBrains Mono 400 for code and keys only

**Character:** A condensed signage face for headings over an avionics-legibility sans built for cockpit displays; the pair reads as stencilled panel lettering over instrument text. All three are self-hosted woff2.

### Hierarchy
- **Display** (800, clamp(2.5rem, 5.4vw, 4.6rem), 0.96): section headlines, max 17ch.
- **Headline** (800, clamp(2.5rem, 3.9vw, 3.75rem), 0.98): the hero headline on its plate; drops to clamp(2.3rem, 8vw, 3.4rem) when the panel stacks.
- **Title** (700, clamp(1.6rem, 2.4vw, 2.1rem), 1.05): row and feature headings.
- **Body** (400, 1rem, 1.6): running text in Dim, 44ch in rows, 62ch for ledes (1.0625rem).
- **Label** (700, 0.75rem, 0.09em, uppercase, tabular numerals): every engraved label: track numbers, protocol tags, lever text, nav, spec terms, log captions, counts.

### Named Rules
**The Engraving Rule.** Labels are B612 bold, uppercase, 0.09em tracking, tabular numerals, 0.75rem. One label style, applied everywhere a plate would be engraved.

**The Tabular Rule.** Every number that could line up (versions, times, track numbers, sizes) uses tabular numerals.

## Layout

A centred 1180px column with a fluid gutter (clamp(40px, 6vw, 96px)). The hero is a full-width mimic panel canvas, clamp(620px, 78vh, 820px) tall, with the headline plate top-left, the "ternix" box bottom-left and six destination rows down the right edge; the canvas draws a frame with four screws and the routes between them. Below the hero a margin track (SVG) runs down the left edge of the content, carrying a lamp per section that lights as you scroll.

Sections open with an engraved plate holding the headline and lede (48px below), then alternate text/screenshot rows on a 1fr : 2fr grid (flipped on alternate rows), 72px apart. Section padding is clamp(88px, 11vw, 148px). Feature lists are two-column spec tables (9.5em term column) divided by hairlines. Inner rhythm steps 10, 14, 22px.

Below 1100px the panel stacks: the canvas hides its fan, destinations become a vertical list with their descriptions shown, the readout and nav go. Below 760px all grids go single-column, download plates go full width, the content keeps a 40px left margin for the track.

## Elevation & Depth

Mostly flat enamel. Depth comes from hairlines and tone steps (panel, plate, raised plate), with only two small physical shadows: plates sit slightly proud of the panel, and lever plates have a 1px lower lip that collapses when pressed. The shadow colour is a theme token (`--shade`), dark at night and a faint warm brown by day.

### Shadow Vocabulary
- **Plate** (`box-shadow: 0 2px 3px var(--shade), 0 14px 28px -18px var(--shade)`): engraved plates and the "ternix" box (first layer only).
- **Lever lip** (`box-shadow: 0 2px 0 -1px var(--rule), 0 6px 14px -10px var(--shade)`): lever and download plates at rest; removed on `:active` with a 2px push down.
- **Lamp socket** (`box-shadow: inset 0 0 0 2px <surface>`): a ring of the surrounding surface inside a lit lamp, so the lamp reads as set into its socket.

### Named Rules
**The No-Glow Rule.** Nothing emits light. Lamps are flat fills with an inset socket ring; no outer glow, no gradients, no blur, no translucency except the lightbox backdrop and the pane veil.

## Shapes

Near-square everywhere: 2px corners on levers, destination rows, switches, protocol tags, code, screenshot frames. Engraved plates have square corners and a second hairline 6px inside the border (outline with negative offset), the engraved-edge signature. Lamps are the only circles (14px; 10px in the switch). Track lines are straight segments joined at 45 degrees with butt caps and mitred joints, broken by small panel-coloured joint gaps. Unavailable things are dashed (dashed border, dashed lamp), not faded.

## Components

### Buttons (lever plates)
Tactile and mechanical: a plate you pull.
- **Shape:** near-square (2px), 48px tall, 20px horizontal padding, Label type, optional 18px stroke icon.
- **Primary (`lever-set`):** bone fill, panel text, bone border. Hover darkens slightly (brightness 0.94).
- **Default:** raised plate fill, bone text, steel border. Hover turns the border bone.
- **Active:** translates 2px down and drops its lip (120ms ease-out).
- **Small:** 36px tall, 14px padding, used in the header.

### Engraved plate
- **Background:** Plate; 1px Rule border plus a Rule outline inset 6px.
- **Shadow:** Plate shadow.
- **Padding:** 30px 32px 28px (22px 20px on phones). Holds one headline and one lede, sized to content up to 900px.

### Destination rows
A route terminus: lamp, track number, server name, protocol tag.
- 44px tall, Plate fill, Rule border, 2px corners; grid of lamp, track id (Label, Dim), name (700, 0.92rem), protocol tag (Label in a steel-bordered 2px box).
- Hover, focus or hot: border turns bone, fill steps to Raised Plate, its route lights on the canvas and the lamp turns from green to bone.

### Lamps
14px circles. Unlit: raised-plate fill, steel rim. Lit: lamp-hue fill and rim with a 2px inset socket ring. States: needs (amber), done (green), failed (red), idle (steel, no ring), ready (hollow green 2px ring), working (bone, blinks 1.4s in two hard steps). Hard steps, no fades: a lamp is on or off.

### Operator log captions
Screenshot captions read as a log line under a Rule hairline: track (T-01), time (13:05 or --:--), route, then the plain-language entry. Label type, Dim, with track and time in full text colour; the entry drops to regular weight sentence case.

### Download plates
226px lever-style plates: lamp, OS label, file name (700), meta (size, tabular, Dim), download icon. The plate matching the visitor's OS lights its lamp green. An unavailable build is dashed and transparent.

### Navigation
Static 60px header on the panel colour with a Rule underline. Brand: Big Shoulders 800 wordmark with a small signal mark (green box, three lines). Nav links in Label type, Dim, turning full text on hover; hidden below 1100px. The theme switch is a plate with a small bone lamp reading "Night" or "Day".

### Mimic panel and track (signature)
The hero canvas draws a framed panel with four screw heads, idle steel routes from the box to each destination, then sets them one by one on load (760ms each, staggered 420ms, exponential ease-out); set routes are 3px bone. Hovering a destination dims the others to 40% and runs a hollow block marker down its route. The page margin carries the same track language in SVG, its section lamps lighting green as they are reached. Reduced motion draws everything set and still.

## Do's and Don'ts

### Do:
- **Do** take colours from the theme tokens so Night and Day stay the same panel; give every new token a Day counterpart.
- **Do** use the Label style (B612 700, 0.75rem, uppercase, 0.09em, tabular numerals) for every engraved label.
- **Do** keep corners at 2px on controls and square on plates; reserve circles for lamps.
- **Do** caption screenshots as log lines: track number, time, route, entry.
- **Do** draw routes as straight segments with 45-degree bends, steel when idle and bone or ink when set.
- **Do** make pressable plates move 2px down on press and change border to bone on hover, at 120ms ease-out.

### Don't:
- **Don't** use amber, red or green for anything that is not a status.
- **Don't** add glow, gradients, glass or blur.
- **Don't** use rounded cards, pill buttons or soft large radii.
- **Don't** show unavailable options by fading them; dash them.
- **Don't** fall back to a near-black page with a neon accent, a headline-left screenshot-right hero, or a row of icon cards.
