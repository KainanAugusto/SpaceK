# SpaceK — Space Intelligence

A launch analytics dashboard built on the complete Launch Library 2 archive — from Sputnik 1 (1957)
to the launches scheduled next week.

Not "when is the next launch". **Explore the history, the market and the trends of spaceflight.**

```
Launch Library 2 → NestJS → PostgreSQL → pure rule functions → analytics → Next.js
```

> **Status:** production release prepared, including the interactive launch map, EN/PT interface,
> read API, isolated database, container hardening, and backup/restore tooling.
> Public demo: https://kainan.site/portfolio/spacek/en
> See [`docs/07-roadmap.md`](docs/07-roadmap.md).

## What makes it different

**It shows you how much it actually knows.** Countdown precision follows the upstream data.
Measured against the real API: of 100 upcoming launches, only **14** have a launch time
precise to the hour or better — **37 are precise only to the year**. So SpaceK renders precision it
has, and nothing more: a ticking clock when the data earns it, `August 2026` when it doesn't,
`2026 (TBD)` when that's the truth.

**Every number can be reproduced on paper.** No AI, no model, no invented weights. The reliability
score is a two-line Bayesian mean, and the provider page shows its inputs — the successes, the
sample size, the prior, the prior weight, the window — so anyone can redo the arithmetic. A metric
you can't explain is a metric you can't defend.

**The hardest constraint is visible in the product.** The Launch Library 2 allows **15 requests per
hour** on anonymous access. `GET /meta/sync` exposes the rolling budget in real time, backed by a
persisted request ledger — so the ceiling isn't just respected, it's auditable.

## Engineering notes

- **A request ledger, not an in-memory limiter.** A counter in memory resets on restart, and a
  deploy mid-backfill blows the quota silently — the API doesn't warn you, it just starts returning
  `429`. The ledger survives, and doubles as the audit trail. → [ADR 0002](docs/adr/0002-sem-redis-sem-fila.md)
- **A resumable, idempotent backfill.** The full archive is ~93 paginated requests ≈ 6 hours of
  wall clock at 15/hour. Killing the process mid-run and restarting resumes at the same offset;
  running it twice changes no row count. Both are tested, not assumed — and proven live: the real
  backfill sat ~12 hours behind a circuit breaker mid-run and resumed at the exact offset on restart.
- **The read path structurally cannot reach the upstream API.** Everything is served from Postgres.
  That means upstream downtime is *incapable* of producing a 5xx — and there is deliberately no
  `SPACEDEVS_UNAVAILABLE` error type in the contract. → [`docs/01-arquitetura.md`](docs/01-arquitetura.md)
- **Small-sample honesty as a hard rule.** A provider with 3 of 3 launches would show 100% and
  outrank SpaceX. Bayesian shrinkage toward the industry base rate plus a visibility floor fixes the
  ranking; the raw rate stays on screen as evidence, never as a sort key. → [ADR 0009](docs/adr/0009-reliability-bayesiano.md)
- **Absent data never renders as zero.** `null` hides; `0` asserts. And `momentum = 0.0` is a
  *value*, distinct from `null` — with its own test.
- **No materialized views**, deliberately diverging from a sibling project's pattern: under 10k rows
  with `COUNT`/`GROUP BY` aggregations, a view is one more sync step and one more source of stale
  data for no measurable gain. Revisit trigger is written down: p95 > 200 ms. → [ADR 0010](docs/adr/0010-sem-materialized-view.md)
- **No payload mass, no cost per kg.** The fields don't exist upstream — `rocket.payloads` comes
  back empty. Rather than estimate them, the slot is forbidden. → [ADR 0005](docs/adr/0005-sem-massa-de-payload.md)

## Stack

| Layer | Choice |
|---|---|
| Monorepo | pnpm workspaces · `apps/api` + `apps/web` |
| API | NestJS 11 · Prisma · PostgreSQL 16 · `@nestjs/schedule` · Zod · Vitest |
| Web | Next.js 16 · React 19 · Tailwind 4 · shadcn/ui · `next-intl` — server-first reads, filter state in the URL, no client cache library → [ADR 0012](docs/adr/0012-leitura-server-first-sem-tanstack-query.md) |
| Charts | Hand-rolled SVG/HTML, no charting library — every axis, gridline and pattern fill is a design decision, not a library default |
| Map | `d3-geo` + `topojson-client` + `world-atlas` — projected in-app, no external tiles → [ADR 0004](docs/adr/0004-mapa-svg-projetado.md) |
| Data | [The Space Devs — Launch Library 2](https://thespacedevs.com/llapi) |

## Running it

```bash
cp .env.example .env
pnpm install
docker compose up -d postgres

pnpm --filter @spacek/api prisma migrate dev
pnpm --filter @spacek/api sync:backfill --from-fixtures   # 0 requests, instant

pnpm --filter @spacek/api start:dev    # :3003 · Swagger at /api/docs
pnpm --filter @spacek/web dev          # :3002
```

Start from fixtures. The real backfill costs ~93 requests and ~6 hours — never the first command in
a fresh environment. Details in [`docs/10-operacoes.md`](docs/10-operacoes.md).

## Documentation

Docs are in Portuguese; code, identifiers and commits are in English.

| Doc | Covers |
|---|---|
| [`docs/design.md`](docs/design.md) | Visual system: palette, typography, surfaces |
| [`docs/00-produto.md`](docs/00-produto.md) | Product thesis, scope, non-goals |
| [`docs/01-arquitetura.md`](docs/01-arquitetura.md) | Components, dependency rules, degradation |
| [`docs/02-modelo-de-dados.md`](docs/02-modelo-de-dados.md) | Schema, indexes, what is not stored |
| [`docs/03-regras-de-negocio.md`](docs/03-regras-de-negocio.md) | **Canonical.** Every formula and threshold |
| [`docs/04-api.md`](docs/04-api.md) | HTTP contract, errors, caching |
| [`docs/05-pipeline-de-dados.md`](docs/05-pipeline-de-dados.md) | Request budget, backfill, cron lanes |
| [`docs/06-frontend.md`](docs/06-frontend.md) | Pages, required states, dataviz rules, i18n |
| [`docs/07-roadmap.md`](docs/07-roadmap.md) | Phases, acceptance criteria, what's deliberately out of scope |
| [`docs/08-decisoes.md`](docs/08-decisoes.md) | Why the hard constraints exist — what was refused, and why |
| [`docs/09-convencoes.md`](docs/09-convencoes.md) | Naming, testing, commit conventions |
| [`docs/10-operacoes.md`](docs/10-operacoes.md) | Deploy, hardening, backup/restore |
| [`docs/adr/`](docs/adr/) | Architecture decisions — **including the rejected ones** |

## Attribution

Launch data provided by [The Space Devs — Launch Library 2](https://thespacedevs.com/llapi).
Mission imagery carries its own credit and license, displayed alongside each image.
