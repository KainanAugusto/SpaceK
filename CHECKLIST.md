# Checklist de implementação — SpaceK

> Espelha `docs/07-roadmap.md`. Cada item foi verificado de fato (código lido, teste rodado,
> endpoint chamado, ou tela aberta no browser) antes de ser marcado.
> Atualizado em 2026-08-28.

Legenda: `[x]` verificado · `[~]` parcial / em andamento · `[ ]` não iniciado

---

## Fase 0 — Fundação e documentação ✅

- [x] Workspace pnpm, `apps/api` + `apps/web`, `tsconfig.base.json`, eslint flat config
- [x] `compose.yaml` com Postgres 16 · `.env.example`
- [x] Schema Prisma completo + 5 migrations
- [x] Swagger em `/api/docs` · filtro RFC 7807 · `GET /meta/sync`
- [x] 11 documentos + `CLAUDE.md` + `AGENTS.md` + `design.md` placeholder + 10 ADRs

## Fase 1 — Cliente LL2, limiter, fixtures ✅

- [x] `spacedevs/` como único ponto de contato com a LL2
- [x] Zod schemas · mapper · backoff/jitter · circuit breaker · `HttpTransport`/`FixtureTransport`
- [x] Fixtures reais + adversariais
- [x] Testes: teto de 15/h nunca ultrapassado · `net_precision` desconhecido → `unknown` ·
      fixture não conta no orçamento

## Fase 2 — Backfill retomável ✅

- [x] `sync:backfill` com `--from-fixtures`, `--window`, `--max-pages`, `--force`
- [x] `SyncRun` como lock com takeover · `sync_cursors` · transação por página
- [x] Idempotência e retomada após kill provadas por teste
- [x] **Backfill real completo: 7.971 lançamentos**, `completedAt` 2026-08-25 06:59:14Z. Ficou
      ~12 h parado num circuit breaker no meio do caminho; watchdog reiniciou sozinho e terminou
- [x] **Nenhuma hora móvel do ledger passou de 15** — verificado ao vivo durante todo o processo
- [x] Sonda de integridade pós-backfill: `remoteCount = localCount = 7.971`, `drift = 0`
- [x] Contagem por operador vs `agency_launch_attempt_count` (`BR-10`) — verificado contra 200
      operadores, **zero divergência**

> **Achado e corrigido nesta sessão:** o primeiro passe de `delta` depois do backfill ficou preso
> em `partial` por 3 dias, sem progresso — a marca d'água partia de época e nunca esgotava dentro
> do teto de 5 páginas/passe. Corrigido fazendo `delta` herdar `completedAt` do backfill como
> marca d'água inicial (`delta.service.ts`), com 2 testes novos. Verificado ao vivo: o passe
> seguinte esgotou em 1 página e avançou a watermark normalmente. Detalhe em
> `docs/05-pipeline-de-dados.md`, seção "delta".

## Fase 3 — API de leitura ✅ (com um defeito corrigido na 6.0)

- [x] `GET /launches`, `/launches/:slug`, `/launches/next`, `/launches/timeline`
- [x] `GET /pads`, `/pads/:slug`, `/facets`, `/meta/sync`
- [x] Pipes Zod · cache headers por rota · `EtagInterceptor` (304 sem query de negócio)
- [x] **Corrigido na 6.0:** o Swagger não publicava schema de resposta nenhum. O `typegen` "gerava
      e compilava" — critério de aceite cumprido na letra — mas produzia `content?: never` em toda
      rota. Ver [ADR 0011](docs/adr/0011-contrato-publicado-por-zod.md)

## Fase 4 — Sync incremental e métricas derivadas ✅

- [x] Lanes `upcoming_near`, `delta`, `reconcile`, `dimensions`, `derived` implementadas e testadas
- [x] `derived` recomputa `provider_stats` por inteiro, na ordem de derivação de `BR-13`
- [x] `BR-01` a `BR-06` como funções puras com teste de números fixos
- [x] `delta` truncado termina `partial` e não avança watermark — testado, e observado ao vivo
- [x] **Calibração feita contra o corpus completo (2026-08-27)**: `RELIABILITY_PRIOR_WEIGHT`,
      `RELIABILITY_MIN_CONCLUDED`, `MOMENTUM_MIN_BASE`, `PARTIAL_YEAR_MIN_ELAPSED` — os quatro
      valores estimados na Fase 0 se confirmaram corretos. Evidência em `docs/03`, cada regra
- [x] 24h sem nenhum `failed` — zero, verificado ao vivo (só `success`/`partial`)
- [~] Pior hora móvel do ledger ≤ 6 — **10** nas últimas 24h, mas inclui as passagens manuais de
      verificação desta sessão (`sync:pass --lane=reconcile/delta/derived`); revisitar depois de
      24h sem intervenção manual
- [x] Nenhum `running` pendurado — nenhuma lane presa no lock
- [x] Top 10 por atividade plausível, verificado ao vivo: SpaceX, CASC, Rocket Lab, Roscosmos,
      CAS Space, ULA, Russian Space Forces, China Rocket, Blue Origin, Arianespace
- [x] `momentum`/`cadence` nulos abaixo do piso, nunca `0` — confirmado ao vivo

## Fase 5 — Providers e Analytics (leitura) ✅

- [x] `GET /providers` · `GET /providers/:slug` com bloco `audit` (C, m, janela, `computedAt`)
- [x] `window=all` + `sort=reliability` → `400 CONFLICTING_FILTERS` (`BR-07`) — testado ao vivo
- [x] `GET /analytics/years` com `BR-12` como função pura testada
- [x] `GET /analytics/orbits` — `unknownCount` separado, nunca descartado (`BR-11`)
- [x] `GET /analytics/providers` · `GET /overview`
- [x] `trailing12Months` exclui lançamento futuro — testado com fixture
- [x] `reliability: null` → `reliabilityBasis: 'insufficient_data'`, nunca `0`

## Fase 6 — Home e Launches

### 6.0 — Fundação ✅

- [x] Tailwind v4 (`@theme` no CSS, sem `tailwind.config.js`) · PostCSS
- [x] shadcn/ui inicializado (`components.json`, `cn`) + button, badge, skeleton, alert, card,
      separator — passam no `strict` com `exactOptionalPropertyTypes`
- [x] `next-intl@4.13.7`: `i18n/routing.ts`, `request.ts`, `navigation.ts`, `middleware.ts`,
      `app/[locale]/`, `generateStaticParams` + `setRequestLocale`
- [x] `timeZone: "UTC"` e formatos nomeados fixados no next-intl — nenhum componente passa opções
      de `Intl` à mão
- [x] **Contrato tipado de ponta a ponta**: `schema.d.ts` foi de 507 linhas vazias para 1.751 com
      tipos reais; `countdownMode: "exact" | "hour" | "day" | "window"` faz `BR-08` virar garantia
      de tipo no frontend
- [x] `lib/api/client.ts` server-first, com `REVALIDATE` espelhando o `Cache-Control` de `docs/04`
- [x] `data-health/`: `StaleBanner` (staleness + `dataSource`), `SampleDeclaration`,
      `ScopeDeclaration`, `Attribution`, `ImageCredit`
- [x] Estados: `Skeleton` (shadcn), `Empty` (nomeia filtros ativos + ação de saída), `ErrorState`,
      `error.tsx`, `not-found.tsx`
- [x] Shell: header com nav e locale switcher, footer com atribuição obrigatória, skip-link
- [x] Tema claro/escuro via `next-themes`, tokens dos dois já definidos
- [x] **Verificado no browser:** `/en` e `/pt-BR` renderizam com dado real; separador de milhar
      correto por locale (`4,894` vs `4.894`); nav e atribuição traduzidos; 360 px sem rolagem
      horizontal; **zero erro de console**
- [x] `build` gera `/en` e `/pt-BR` como SSG · typecheck e lint limpos nos dois apps

### 6.1 — Identidade visual ✅

- [x] Proposta de `design.md` escrita: tese ("cor é dado, nunca decoração"), paleta com mapeamento
      `success`/`partial_failure`/`failure`/`pending`, três famílias tipográficas (Space Grotesk /
      Inter / JetBrains Mono) com papel definido para cada, escala, ritmo de espaçamento, grid,
      tratamento de gráfico, os cinco estados, tema claro e escuro — marcada **PROPOSTA** no topo
      do arquivo, não definitiva até o dono aprovar
- [x] Tokens aplicados em `globals.css` e fontes via `next/font/google` (self-hosted, zero request
      externo) — para poder ser visto rodando, não só lido
- [x] **Achado corrigido no processo**: os valores iniciais de `success`/`partial`/`pending` no
      tema claro reprovavam contraste AA contra fundo branco (âmbar chegou a **2,53:1**, abaixo até
      do piso de 3:1 para elemento não-textual). Medido com contraste real (canvas, não estimativa
      de OKLCH) e corrigido — os quatro agora ficam entre 5,48:1 e 7,58:1 nos dois temas. Valores e
      método documentados em `design.md`
- [x] Verificado no browser: `/en` claro e escuro, fontes carregando (`Space Grotesk` em H1/logo,
      `Inter` no corpo), zero erro de console, `build` de produção limpo
- [x] **Segunda opinião via Google Stitch** (`stitch-prompt-home.md`): confirmou a tese e trouxe
      três refinamentos incorporados — escala tipográfica nomeada (bate quase 1:1 com a escala
      default do Tailwind), raio em 5 degraus explícitos (2/4/6/8/12px, substituindo o `calc()` de
      um valor só), elevação por borda em vez de sombra (`--border-strong` novo). Cores de status
      e tema claro do Stitch descartados — ele não deu hex de status e não gerou tema claro
- [x] **Achado corrigido no processo, de novo**: repeti o mesmo erro de autorreferência CSS que já
      tinha corrigido nas fontes — declarar `--radius-sm` em `:root` E em `@theme inline`
      referenciando a si mesmo. Corrigido: raio não varia por tema, vive só no `@theme`
- [x] **Aprovado pelo dono em 2026-08-27**

### 6.2 — Sistema de movimento ✅

- [x] `Reveal` (`animation-timeline: view()`), `Parallax` (`animation-timeline: scroll()`),
      `ScrollProgress` (`animation-timeline: scroll(root)`) — os três Server Components, puro CSS
- [x] `Pin` (`position: sticky`, Server Component) + `useActiveStep` (`IntersectionObserver`,
      Client, ~35 linhas)
- [x] [ADR 0013](docs/adr/0013-movimento-sem-biblioteca.md) — por que nem GSAP nem Motion
- [x] `docs/06-frontend.md` atualizado com a tabela dos 4 primitivos
- [x] Guard duplo `@supports` + `prefers-reduced-motion` em toda regra — verificado numa página de
      teste temporária (removida após a verificação): os 6 cards de `Reveal`, mesmo fora de tela e
      nunca revelados pelo scroll, ficam com `opacity: 1` / `transform: none` quando a animação é
      neutralizada — nunca invisíveis
- [x] `useActiveStep` verificado ao vivo: o passo ativo muda corretamente (0 → 1 → 2) conforme a
      posição de scroll, via `IntersectionObserver` real, não simulado
- [x] Zero risco de CLS por construção — toda animação usa `translate`/`scale` (propriedades de
      compositor), nunca `top`/`margin`; `ScrollProgress` é `position: fixed`, fora do fluxo
- [x] `typecheck`/`lint`/`build` limpos nos dois apps depois da remoção da página de teste

### 6.3 — Home ✅

- [x] Herói (`BR-08`/`BR-09`): `components/countdown/Countdown.tsx` cobre os quatro `countdownMode`
      (`exact` tickando ao segundo, `hour` ao minuto, `day` e `window` estáticos, com sub-rótulo de
      mês/trimestre/semestre/ano via `netPrecision` — nunca redeclarando o modo), janela ao lado do
      contador quando a dispersão passa 60 min, `isAwaitingResult`, `Janela aberta` sem contar
      negativo, e idade do dado sempre visível
- [x] `components/home/Hero.tsx` cobre os cinco degraus de `BR-09`, incluindo `EM VOO AGORA` (0),
      `Data não confirmada` (3) e o fallback para o último `CONCLUDED` (4, `isFallbackToPast`)
- [x] `StatusPip` (`components/launch/StatusPip.tsx`) — pip + rótulo por extenso, nunca cor sozinha;
      `in_flight` é pulso monocromático, não uma quinta cor (design.md)
- [x] This Week, últimos 12 meses, barras por ano (`BR-12`), top 10 operadores (`BR-03`/`BR-04`/
      `BR-05`, momentum oculto abaixo do piso, `Not enough flights` sem porcentagem), resumo do mapa
- [x] Um request (`GET /overview`) · `Reveal` nos blocos abaixo do herói, `Parallax` só no herói
- [x] **Achado e corrigido nesta sessão — bug de contrato, não de UI:** `/overview` devolvia anos
      2018–2039 em vez de 2007–2026. `analytics.years()` retorna todo ano com linha em `launches`,
      incluindo manifesto futuro esparso (a LL2 tem lançamento agendado até 2039); o `.slice(-20)`
      de `overview.service.ts` pegava a cauda cronológica inteira, cauda essa dominada por anos
      futuros quase vazios, em vez dos 20 anos passados/corrente que a UI promete. Corrigido
      filtrando `year <= now.getUTCFullYear()` antes do `slice`. Suite completa (187 testes) voltou
      a passar depois do fix; nenhum teste cobria este caminho antes — é composição, não regra pura
- [x] **Achado e corrigido: `status-unknown` usado onde a cor certa era `status-pending`.** A barra
      do ano corrente tinha "sobra" (`total − success − partial − failure`) por incluir `UPCOMING`
      ainda não decidido dentro do ano (`BR-01`) — isso é `pending`, não dado ausente. Recolorido
      para `status-pending` com legenda própria; `status-unknown` fica reservado para `BR-11` de
      verdade (órbita desconhecida etc.)
- [x] **Achado e corrigido: `/favicon.ico` caindo no segmento dinâmico `[locale]`.** Sem
      `app/favicon.ico`, o roteador do App Router casava a rota como `locale = "favicon.ico"`,
      chegando a `Intl.DisplayNames(["favicon.ico"], …)` no Hero e lançando `RangeError` (recuperado
      pelo Next, mas logado a cada request). Corrigido com um `favicon.ico` real na raiz de `app/`
- [x] **Achado e corrigido: mismatch de hidratação no contador.** `Date.now()` no primeiro render do
      servidor diverge do instante da hidratação no cliente por até alguns segundos — exatamente o
      caso que o React documenta para `suppressHydrationWarning` (relógio/data), aplicado ao texto
      do contador e à legenda de frescor
- [x] Verificado no browser: `/en` e `/pt-BR`, tema claro e escuro, 360 px sem rolagem horizontal
      (gráfico de anos rola no próprio container), zero erro de console em aba limpa, `build` de
      produção gera `/en` e `/pt-BR` como SSG com dado real

### 6.4 — Launches ✅

- [x] Tabela filtrável — busca, ano, operador, país do sítio, foguete, órbita, status, resultado —
      todo filtro vive na URL (ADR 0012), `LaunchFilters.tsx` reescreve `searchParams` via
      `router.replace` dentro de `useTransition`, nunca guarda resultado em estado próprio
- [x] `status` e `outcome` são mutuamente exclusivos na UI (a API já prioriza `status` quando os
      dois chegam juntos) — escolher um limpa o outro
- [x] Busca com debounce de 400 ms e guarda de mínimo 2 caracteres (a API rejeita `q` curto com
      `400`) — nunca dispara request inválido enquanto o usuário ainda digita
- [x] Paginação 25/página, `Pagination.tsx` só com `Link`, sem JS — funciona com JS desabilitado
- [x] Coluna de data honesta (`BR-08`) via `LaunchDate` (Server Component) — reaproveita
      `formatWindowText`, extraído do `Countdown` nesta fase para as duas superfícies nunca
      divergirem sobre o que "2026 (TBD)" significa
- [x] 360–767 px vira lista de cards (design.md) — as duas árvores (`<table>` e `<ul>`) ficam no
      DOM, visibilidade troca por CSS (`hidden md:block` / `md:hidden`), sem duplicar request
- [x] Estado vazio nomeia os filtros ativos e oferece "Clear filters" — verificado com
      `year=1957&status=in_flight`
- [x] `loading.tsx` com skeleton na altura final; erro cai no `error.tsx` do locale (já cobre rotas
      filhas)
- [x] **Achado e corrigido — `formatCountry` derrubava a página com `RangeError`.** A LL2 usa `"??"`
      como país de sítio desconhecido (17 pads). `Intl.DisplayNames.of()` exige o *formato* alpha-2
      (`[A-Z]{2}`), não só o tamanho — `"??"` tem 2 chars e passava no guard antigo, mas não é uma
      região válida e o construtor lança em vez de cair no fallback. Corrigido com um regex de
      formato antes de chamar `Intl`; nunca mais string crua nem exceção
- [x] **Achado e corrigido — mesmo bug de `NaN` da 6.3, de novo.** `Pagination.tsx` formatava
      `total` com `format.number(...)` e passava a STRING resultante para `{count, number}` do
      ICU, que tenta reformatar e produz `NaN`. Corrigido passando o número cru — o padrão a
      lembrar: `{x, number}` do `next-intl` já FORMATA, nunca pré-formatar antes de interpolar
- [x] **Achado e corrigido — `orbitId=0` era tratado como "sem filtro".** `Elliptical Orbit` é um id
      real (`0`, per `facets.orbits`) e `0` é falsy em JS — `hasActiveFilters`, `describeActiveFilters`
      e `buildQueryString` usavam truthy-check (`if (filters.orbitId)`), então filtrar por essa
      órbita específica escondia o botão "Clear filters" e o rótulo do filtro ativo (a busca em si
      já funcionava, via `toApiParams`, que usa `??`). Corrigido trocando os três truthy-checks por
      `!== null`. Verificado ao vivo: `?orbitId=0&year=1957` agora mostra "Orbit: Elliptical Orbit"
- [x] **Achado, não é bug — a LL2 tem uma órbita real chamada "Unknown"** (dimensão própria,
      distinta de `orbitId=none`/órbita nula). Rótulo da fatia sintética trocado para "No orbit
      data"/"Sem dado de órbita" nos três lugares que a citam, para as duas opções nunca lerem
      igual num dropdown ou numa coluna
- [x] Verificado no browser: filtro real (`status=success` bate 100% com o pip verde), `year=2020`
      filtra e re-ordena corretamente, `/en` e `/pt-BR`, 360 px sem rolagem horizontal (lista de
      cards), console limpo em aba nova, `build` de produção gera `/en/launches` e `/pt-BR/launches`

## Fase 7 — Companies, Mission detail, Analytics ✅

- [x] **Pré-requisito resolvido:** `LaunchDetailResponseDto.rocket` ganhou `reusable`/`maidenFlight`
      (docs/06 pede "foguete (família, reusável, voo inaugural)" na Mission Detail — o dado já
      existia em `rocket_configs` desde a Fase 4, só não estava exposto). Novo `rocketDetailRefSchema`
      (estende `rocketRefSchema`), usado só em `launchDetailSchema` — lista/timeline/facets/providers
      continuam no `RocketRef` compacto. Teste novo em `launches.service.spec.ts` (188 no total).
      `docs/04-api.md` atualizado no mesmo commit
- [x] **Primitivos de gráfico compartilhados** (`components/charts/`): `StackedYearBars.tsx`
      extraído de `home/YearsChart.tsx` (mesmo componente, shape genérico — `home/YearsChart.tsx`
      virou wrapper fino, zero mudança visual verificada no browser); `CategoryBreakdown.tsx` novo
      (lista de barras — órbita e foguete usados, não donut — 29 tipos reais de órbita na LL2
      tornariam um donut ilegível; fatia `unknown` hachurada só quando fornecida, cor nunca varia
      por categoria); `ProviderComparisonBars.tsx` novo (escala 0–100% nunca truncada, BR-03).
      `ui/tooltip.tsx` e `ui/progress.tsx` novos, sobre `radix-ui` (já dependência, zero pacote novo)
- [x] **Companies — ranking (`/companies`)**: sort (atividade/reliability/total/cadência/momentum,
      sempre janela de 10 anos — BR-07, nunca all-time) + filtro de país, estado na URL. Linha:
      nome+país, `"X voados · +Y planejados"` (BR-01), reliability+cru, momentum, cadência nos três
      estados de BR-06 (`13.8/mês` ativo · `contagem · último voo em AAAA` dormant · `contagem ·
      AAAA–AAAA · pico: N em AAAA` historical — os três verificados ao vivo contra dado real).
      `globalSuccessRate` exibido como contexto. Dual-render tabela/card (360px)
- [x] **Companies — ficha do operador (`/companies/[slug]`)**: `ReliabilityAudit.tsx` — a fórmula
      bayesiana de BR-03 com `n`/`m`/`s`/`C` reais em chips (tooltip explicando cada um), três
      barras na mesma escala 0–100% (cru vs. encolhido vs. `C` do setor), resultado final sempre
      `stats.reliability` do servidor, nunca recalculado localmente. `historical` suprime o bloco
      inteiro e mostra só a nota BR-06 — verificado ao vivo (Orbital ATK). Foguetes/órbitas usados,
      lançamentos por ano, recentes/próximos (reaproveitando `LaunchTable`), `llConsecutiveSuccesses`
      rotulado como número da LL2. 404 real via `notFound()` em slug inexistente
- [x] **Três bugs achados e corrigidos nesta etapa:**
      1. `Pagination.tsx` (de Launches) tinha o texto "{count} launches" embutido — Companies
         herdava "56 launches" em vez de "56 companies". Corrigido tornando `totalLabel` uma prop
         (texto pronto, montado por cada página), e movendo label/prev/next/pageOf pro namespace
         genérico `pagination` (antes vivia em `launches.pagination`)
      2. `ProviderRankingRow` original retornava um Fragment com `<tr>` E `<li>` juntos, os dois
         acabando dentro de `<tbody>` E de `<ul>` ao mesmo tempo — HTML inválido, hidratação
         quebrada. Corrigido separando em `ProviderRankingTableRow`/`ProviderRankingCard`
         (mesmo padrão de `LaunchTable.tsx`, que já fazia isso certo)
      3. Logo de operador (`next/image`, `width`/`height` fixos 48×48) colapsava pra ~5px de altura
         com wordmarks largos (ex. SpaceX) — o reset `img { height: auto }` do Tailwind vencia o
         `height` fixo, esticando pela proporção natural da imagem. Corrigido com `fill` +
         `object-contain` num container de tamanho fixo, robusto a qualquer proporção de logo
- [x] **Mission detail (`/launches/[slug]`)**: página de fatos — status, `Countdown` reusado do
      Hero quando o lançamento ainda não decidiu (mesmo BR-08), `LaunchDate` estática quando já
      concluído. Foguete mostra `reusable`/`maidenFlight` (o par de campos do pré-requisito).
      Imagem sem `Parallax` (regra dura, ADR 0013), `ScrollProgress` no topo (a doc reserva esta
      página pra isso). `agencyAttemptCount` rotulado como número da LL2 (BR-10). Sem seção de
      webcast nem PAYLOAD (confirmado, não construídas). 404 real em slug inexistente. Verificado
      ao vivo: lançamento concluído (Ariane 62) e futuro (Vega-C, contando), EN/PT-BR, 360px
- [x] Esquecimento pego na revisão: página não tinha `StaleBanner` (toda tela com dado LL2
      precisa) e tinha uma `Attribution` redundante com a do footer — corrigidos antes de fechar
- [x] **Analytics (`/analytics`)** — a página de maior ambição visual da Fase 7, primeira
      consumidora real de `Pin`+`useActiveStep` (construídos na 6.2, reservados pra cá desde a
      ADR 0013). Filtros compostos (`fromYear`/`toYear` — intervalo, diferente do `year` único de
      Launches — operador, país, foguete, órbita; **sem `status`**: a API de analytics não tem
      esse parâmetro e filtrar por resultado não faz sentido numa tela cujo gráfico já decompõe
      por resultado — divergência da prosa de `docs/06` sinalizada, não implementada). Três
      gráficos, cada um com `scope.launchCount` visível e uma frase de uma linha verdadeira no
      dado (regras 3 e 6 de honestidade de dataviz), calculada só de números que a API já devolve:
  - **Lançamentos por ano** — `StackedYearBars` (sem corte de 20 anos, 1957–presente) dentro do
    scrollytelling: gráfico fixo (`Pin`) + 4 eras reais do voo orbital rolando ao lado
    (`useActiveStep`), cada era esmaecendo os anos fora do seu intervalo no MESMO gráfico
  - **Distribuição por órbita** — `CategoryBreakdown`, `unknownCount` sempre citado por fora do
    array (a API já separa assim, BR-11)
  - **Comparação entre operadores** — `ProviderComparisonBars`, escala 0–100% nunca truncada
    (BR-03) — a compressão das barras quase-cheias entre 83–99% é a prova visual da tese do
    produto
  - Estado vazio (`scope.launchCount === 0`) reaproveita `Empty` com filtros nomeados
- [x] **Achado e corrigido — "grid blowout" no scrollytelling.** A coluna do gráfico (dentro de
      `Pin`) crescia pro `min-width` interno do gráfico (~2800px, 70 anos × 40px) em vez de
      respeitar a faixa `1fr` da grade — CSS Grid não limita item sem `min-width: 0` explícito.
      Empurrava a coluna de texto pra fora da tela (só visível rolando o **body** inteiro na
      horizontal — violação direta da regra "body nunca rola horizontal"). Corrigido com
      `min-w-0` no `Pin` desta instância. Verificado: `body.scrollWidth` volta a bater com
      `innerWidth` nos três breakpoints
- [x] **Limite de verificação registrado, não um bug:** a troca de estágio ativo do scrollytelling
      (`useActiveStep`) não pôde ser observada rolando programaticamente nesta sessão — a aba do
      ambiente de automação reporta `document.visibilityState: "hidden"`/`hasFocus: false` de
      forma persistente (mesmo em primeiro plano), e o Chromium suprime a entrega de callbacks do
      `IntersectionObserver` pra conteúdo que ele considera em segundo plano. Diagnosticado com
      `console.log` dentro do observer: os 4 `ref`s chegam corretamente populados (o hook recebe o
      que precisa), mas nenhum callback — nem o inicial, obrigatório por spec — chega a disparar.
      O hook em si já foi verificado ao vivo, com scroll real, na Fase 6.2 (registrado no
      checklist daquela fase: "o passo ativo muda corretamente (0 → 1 → 2)"); esta integração só o
      consome, sem alterar seu miolo. Diagnóstico limpo do código antes de fechar

## Fase 8 — Launch Map e produção

- [~] Em andamento — lado do mapa pronto, produção não iniciada
- [x] `/[locale]/map`: `world-atlas` (110m) + `d3-geo` (`geoNaturalEarth1`) + `topojson-client`
      no client component `LaunchMap.tsx` — zero request externo, zero tile provider (ADR 0004).
      Filtros ano/operador/país/status na URL (mesmo padrão de `LaunchFilters`/`AnalyticsFilters`)
- [x] **Cada pad é um elemento focável por teclado** — a promessa da ADR 0004 que não tinha padrão
      nenhum implementado no código antes desta fase. `<circle role="button" tabIndex={0}>`;
      `onFocus`/`onClick`/`Enter`/`Espaço` selecionam e atualizam o painel de detalhe ao lado
      (lançamentos, último/próximo lançamento, operador mais ativo). Verificado ao vivo: foco por
      Tab move o anel visível e atualiza o painel, nos dois temas
- [x] `omittedWithoutCoordinates` (`BR-11`) exibido sempre que `> 0`, **fora** do bloco do mapa —
      um recorte filtrado pode bater só em sítios sem coordenada, e o aviso não pode desaparecer
      junto com o mapa vazio. **Não visto renderizado com dado real** — nenhum lançamento no corpus
      atual cai nessa condição; o caminho é um `> 0` simples, não uma regra complexa
- [x] Estilo do mapa documentado em `design.md` (nova seção "Mapa (Fase 8)") — não existia
      nenhuma diretriz visual antes; terra/marcador reusam os tokens neutros do resto do produto,
      sem cor nova (pad não tem "resultado" próprio, diferente de lançamento)
- [x] Estado vazio (`year=1957&countryCode=AU`) nomeia os filtros ativos e oferece limpar —
      verificado ao vivo
- [x] Verificado no browser: `/en` e `/pt-BR`, tema claro e escuro (via `localStorage` — **não
      existe toggle de tema na UI**, achado pré-existente, fora do escopo desta fase), 360 px sem
      rolagem horizontal (grid vira 1 coluna), console limpo, `build` de produção gera `/en/map` e
      `/pt-BR/map` como SSG
- [ ] Lighthouse acessibilidade ≥ 95 — não medido nesta sessão
- [ ] `compose.prod.yaml` + Caddy — não existe
- [ ] **Achado: pré-requisito maior que o escopo sugere.** Não existe `Dockerfile` para `api` nem
      `web`, e `compose.yaml` (dev) só define `postgres` — sem serviços `api`/`web` na base para
      `compose.prod.yaml` sobrepor, como `docs/10-operacoes.md` pressupõe
- [ ] Hardening (`read_only`, `cap_drop`, limites) — não iniciado
- [ ] `scripts/backup-postgres.sh` / `restore-postgres.sh` — não existem
- [ ] README em EN com screenshots — README já tem prosa completa, mas sem screenshot nenhum;
      status também desatualizado (dizia "Phase 0 complete"), corrigido nesta sessão

---

## Resumo

| Fase | Status |
|---|---|
| 0 — Fundação | ✅ |
| 1 — Cliente LL2 | ✅ |
| 2 — Backfill | ✅ 7.971 lançamentos, drift 0, `BR-10` verificado |
| 3 — API de leitura | ✅ (defeito de contrato corrigido na 6.0) |
| 4 — Sync + derivados | ✅ calibração feita, 0 `failed` em 24h |
| 5 — Providers e Analytics | ✅ |
| **6.0 — Fundação do web** | ✅ |
| **6.1 — Identidade visual** | ✅ aprovada pelo dono em 2026-08-27 |
| **6.2 — Sistema de movimento** | ✅ |
| **6.3 — Home** | ✅ |
| **6.4 — Launches** | ✅ |
| 7 — Companies, Mission detail, Analytics | ✅ |
| 8 — Launch Map e produção | ~ mapa ✅, produção ❌ |

**Próximo passo:** Fase 8, lado de produção — Dockerfiles para `api`/`web` (pré-requisito não
itemizado no roadmap original), serviços `api`/`web` em `compose.yaml`, `compose.prod.yaml` +
Caddy sobre eles, hardening, `scripts/backup-postgres.sh`/`restore-postgres.sh`, e screenshots
reais no README.
