# Design

> Direction updated on 2026-10-08 at the owner's request: a visually distinctive, responsive
> product, consistent with the portfolio, that keeps its metrics honest.

## Direction

Space Intelligence with a space-themed identity: navy background, layered surfaces, mint for
actions and cyan for visual navigation. Subtle orbits in the intro give it character without
continuous animation or decorative external images.

Brand colors never mean success or failure. Outcomes use a separate domain scale, always
accompanied by text, a count and a unit. No visual change alters a formula.

## Palette

| Token | Light | Dark | Role |
|---|---|---|---|
| background | #f4f8fb | #071320 | base |
| foreground | #15283e | #edf6fc | text |
| card | #ffffff | #0e2032 | panel |
| muted | #e5edf4 | #183149 | controls and chart track |
| muted-foreground | #52677c | #a4b9cc | secondary text |
| primary | #0a766b | #7aead3 | action, focus and emphasis |
| primary-foreground | #ffffff | #082721 | text on action |
| brand-cyan | #176e95 | #86d9ff | support color and site marker |
| border | #d2dfe9 | #234057 | separation |
| secondary | #e5f2f0 | #143c3a | selection |
| secondary-foreground | #17544f | #b3f5e6 | selected text |

Dark is the default theme; the light theme is complete and handled by next-themes. Primary and
muted-foreground meet AA contrast against the base in both. Title gradients use readable text
colors.

Outcome state stays in OKLCH, applied uniformly to text, pip and chart:

| Token | Light | Dark |
|---|---|---|
| success | oklch(0.50 0.15 152) | oklch(0.70 0.15 152) |
| partial | oklch(0.45 0.14 75) | oklch(0.80 0.15 75) |
| failure | oklch(0.52 0.20 25) | oklch(0.68 0.20 25) |
| pending | oklch(0.45 0.05 250) | oklch(0.70 0.04 250) |
| unknown | oklch(0.55 0.01 250) | oklch(0.55 0.01 250) |

## Typography and geometry

Space Grotesk for headings, Inter for body text, JetBrains Mono with tabular-nums for numbers.
Fonts are self-hosted through next/font. H1 is 36-60 px depending on viewport and always wraps
naturally. Body is 14 px, caption 12 px. Nothing depends on text inside images.

4 px grid and Tailwind v4 utilities. Radius: chip 4 px, input 8 px, card/button 12 px,
panel 16 px, intro 20 px. Surfaces use a border and a tonal layer; decorative orbits have low
opacity and `pointer-events: none`.

## Surfaces

- Intro: wide title with a readable gradient, a cropped base and four exploration cards.
- Next launch: licensed image with overlay, date at its real precision, label and facts.
- Stats: separate tiles with counts, outcome conveyed by text and a consistent color.
- Charts: zero axis and sample size visible; categories in mint, outcomes in their own scale.
- Map: D3 SVG with no tiles or API key; cyan for sites and mint for the selection; a native
  list on mobile.
- Catalog: filters in the URL, feedback while navigating, a scrollable table and cards on mobile.
- Detail pages: layered sections and auditable arithmetic, never inventing missing information.

## Interaction, responsiveness and motion

Compact navigation on mobile, touch targets of at least 40 px and visible focus. The grid goes
from one or two columns to four with no fixed widths. No panel requires more width than the
viewport; a table may scroll inside its container when needed.

Card hover moves 3 px and highlights the border; charts respond to focus, hover and touch.
Reveal/parallax follow ADR 0013: native CSS with a readable fallback and
`prefers-reduced-motion`. There is no ornamental continuous animation and no extra motion
library.

## Data states

Loading keeps the final dimensions; empty names the active filters and offers to clear them;
errors offer a retry. Missing data is null and never zero (BR-11). A non-live source stays
identified by SourceNotice. The sample size and exact UTC date stay visible; freshness,
contract and budget are operational states exposed at /meta/sync. The public interface shows no
staleness banner.
