# Prompt para o Google Stitch — Home do SpaceK

> Cole o bloco abaixo (em inglês — é a língua em que esses geradores respondem melhor) no Stitch.
> Baseado em `design.md` e `docs/06-frontend.md`. Screen único (Home) porque é onde a tese do
> produto e o componente mais importante (o contador) aparecem juntos — depois dá pra pedir as
> outras telas (Launches, Companies, Analytics, Mission detail) referenciando este mesmo sistema.

---

```
Design the home screen of "SpaceK", a space launch intelligence dashboard — NOT a countdown site,
NOT a generic corporate analytics dashboard. Web app, dark mode as the primary theme, desktop
viewport (1440px), data-dense but calm.

CORE DESIGN PRINCIPLE: color is data, never decoration. The entire UI chrome is near-monochrome —
background, text, borders, all neutral gray. The ONLY chromatic colors in the whole interface are
four status colors, and they only ever appear on top of a real launch outcome. No brand-blue
buttons, no colorful accents, no gradients. Interactive elements (links, nav) use underline and
contrast, not hue.

COLOR TOKENS (dark theme, exact hex):
- Background: #0a0a0a (near-black, not pure black)
- Foreground / primary text: #fafafa
- Muted surface (cards, subtle panels): #262626
- Muted foreground (secondary text, axis labels, captions): #a1a1a1
- Border / hairline dividers: rgba(255,255,255,0.10)
- Status success (launch succeeded): #46b86e — teal-green, not pure green
- Status partial (partial failure, half-credit): #f5ae39 — amber
- Status failure (launch failed): #fc5855 — vermillion-red, not pure red (success/failure are
  deliberately shifted off the pure green/red pair for colorblind accessibility)
- Status pending (go/tbd/tbc/hold — not a result yet): #8ca1b7 — desaturated blue-gray, barely
  distinguishable from neutral on purpose
- Status unknown / missing data: #6d7277 — pure gray, no hue at all

TYPOGRAPHY (three families, each with one job):
- Display / large headings: Space Grotesk — geometric sans, confident but technical, not flashy
- Body / UI text, nav, labels: Inter — clean, highly legible at small sizes
- ALL numeric data, tables, and especially the countdown clock: JetBrains Mono — monospaced, so
  digits never shift width as they change. This is the signature typographic choice: the
  countdown must look like an instrument-panel readout, not a movie-style rocket launch clock.

Border radius: small and crisp (6px), not the soft/bubbly rounded-corner look of typical consumer
apps — this should read as a precision instrument, not a lifestyle app.

LAYOUT — six stacked sections, top to bottom, generous vertical spacing between sections, tighter
spacing within each:

1. HERO (largest section, ~40% of viewport height)
   - Small eyebrow label: "NEXT LAUNCH"
   - Large countdown clock in JetBrains Mono, huge (72px+), format "T− 2d 04h 21m" — NOT ticking
     seconds (this specific example has only hour-level precision, so no seconds shown at all,
     by design — most launches in this product don't have exact-second precision, and showing
     fake precision would be dishonest)
   - Below the clock, small muted-gray caption: "Data updated 12 min ago" — signals freshness
     without implying the countdown itself is live-updating from a fresh source every second
   - Mission name in Space Grotesk, large: "Long March 5 | Chang'e 7"
   - Row of metadata chips/labels below: rocket "Long March 5", provider "CASC", pad "LC-101,
     Wenchang", orbit "Lunar Orbit", status badge "GO" in the pending/blue-gray color (not green —
     GO is confirmed-but-not-flown-yet, distinct from a success outcome)
   - Subtle, slow parallax hint on a faint background launch photo — image should look secondary,
     text stays crisp and readable on top with a dark gradient overlay for contrast

2. THIS WEEK (horizontal scrolling row of 5-6 compact launch cards)
   - Each card: date, mission name (truncated), status color as a small left-edge accent bar (not
     a colored background — just a 3px accent stripe), provider name in muted gray
   - One card in the middle shows status "in_flight" with a small pulsing/live indicator instead
     of a countdown — label "LIVE NOW", no color, just the word and a subtle pulse animation

3. LAST 12 MONTHS (a compact stat row, three numbers side by side, JetBrains Mono for the numbers)
   - "412 launches" · "398 successful" · "97.0% success rate" — each number large, label small
     and muted underneath. This block deliberately says "trailing 12 months", never "this year"

4. LAUNCHES PER YEAR (horizontal bar chart, last 20 years, years on x-axis)
   - Each bar is a stacked segment: success (#46b86e) at bottom, partial (#f5ae39) next, failure
     (#fc5855) on top — thin, precise bars, hairline gridlines only horizontal, muted gray, no
     vertical gridlines
   - The current year's bar is rendered with a dashed/hatched outline instead of a solid fill,
     with a small "projected" label above it — visually distinct from the solid closed years
   - Axis labels in JetBrains Mono, small, muted gray

5. TOP OPERATORS (a compact ranking table, 10 rows)
   - Columns: rank number, operator name (Inter), a small reliability score in large JetBrains
     Mono next to a smaller raw fraction like "690/700 · 98.7%", and a tiny sparkline or arrow
     indicator for momentum
   - One row near the bottom shows "Not enough flights" in italic muted gray instead of a score —
     this is intentional, showing how the design handles insufficient data (never shows 0% or a
     dash, always an explicit sentence)

6. MAP SUMMARY (small footer-like band)
   - "182 launch pads across 34 countries" in muted text with a small "View map →" link
   - A tiny, abstract world-map silhouette icon, monochrome, no colored pins

FOOTER: hairline top border, small text: "Data provided by The Space Devs — Launch Library 2"
as an underlined link, plus "A portfolio project."

MOOD: mission-control telemetry, not marketing. Confident about what IS known, visually honest
about what ISN'T (no fake countdown precision, no color used just to look lively). Generous
whitespace in the hero, denser information in the ranking table and bar chart. This is a tool for
someone who tracks the space industry seriously — think Bloomberg terminal restraint crossed with
NASA mission-control clarity, not a flashy space-tourism marketing site.
```

---

## Se for gerar mais telas depois

Cole este parágrafo curto no início de qualquer prompt seguinte, para o Stitch manter o mesmo
sistema sem repetir tudo:

```
Same design system as the SpaceK home screen: dark background #0a0a0a, near-monochrome UI with
color reserved only for four status states (#46b86e success, #f5ae39 partial, #fc5855 failure,
#8ca1b7 pending), Space Grotesk for headings, Inter for body, JetBrains Mono for every number,
6px border radius, mission-control-instrument mood, not a marketing site.
```

Telas que fazem sentido pedir na sequência, cada uma com o próprio inventário em
`docs/06-frontend.md`: **Launches** (tabela filtrável, vira lista de cards em mobile), **Companies**
(ranking + ficha do operador com o bloco `audit`), **Mission detail**, **Analytics**
(scrollytelling — gráfico fixo, afirmações rolando ao lado).
