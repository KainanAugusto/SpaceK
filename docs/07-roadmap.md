# 07 — Roadmap

## Atualização 2026-10-08 — sincronização contínua e identidade visual

Janela próxima a cada 15 minutos com quatro slots/h reservados; volume e retries seguem o ledger
persistido de 15/h. `429` participa do breaker, cujo estado é auditável em `/meta/sync`. A leitura
de páginas continua independente da fonte. Navegador atualiza somente leitura local e suspende
em abas ocultas/offline. Interface navy/mint, introduções por área, tiles e gráficos responsivos.
Datas UTC precisas substituem alarmes de atraso. Contrato e amostras seguem explícitos.
Validação: 199 testes da API, typecheck, lint e build de produção.

> Release de produção (2026-10-07): mapa e interface EN/PT revisados; filtros combinados,
> navegação móvel e estados recuperáveis corrigidos. API com reserva persistente de orçamento,
> timeout, readiness e 195 testes passando. Next.js 16/React 19, Dockerfiles, compose de produção,
> banco dedicado no PostgreSQL existente e scripts de backup/restore-check implementados.
> A publicação e suas evidências operacionais estão em `10-operacoes.md`.

Oito fases. Cada uma entrega algo verificável, e **nenhuma avança sem cumprir o critério de
aceite**. A ordem não é sugestão: cada fase existe porque a próxima depende dela.

## Fase 0 — Fundação e documentação ✅

Workspace pnpm · `apps/api` + `apps/web` esqueleto · `tsconfig.base.json` · eslint flat config ·
`compose.yaml` com Postgres 16 · `.env.example` · schema Prisma completo · migration inicial + o
SQL cru de [`02`](02-modelo-de-dados.md) · Swagger em `/api/docs` · filtro RFC 7807 ·
`GET /meta/sync` respondendo honestamente sobre banco vazio.

**E os 11 documentos + `CLAUDE.md` + `AGENTS.md` + `design.md` placeholder + os 10 ADRs.**

*Visível:* Swagger abre, e `/meta/sync` devolve
`{ coverage: { launchCount: 0, isComplete: false }, freshness: { staleness: 'critical' } }`.

> A maquinaria de honestidade existe **antes** de existir dado. Essa ordem é deliberada: é o que
> impede o "a gente coloca o banner de dado velho depois".

*Aceite:* `pnpm install` e `docker compose up -d postgres` funcionam · `prisma migrate dev` aplica
limpo do zero · `EXPLAIN` mostra `Bitmap Index Scan on launches_name_trgm_idx` numa busca `<%` ·
nenhum documento tem `TODO` ou seção vazia.

## Fase 1 — Cliente LL2, limiter, fixtures ✅

`apps/api/src/spacedevs/` — o único lugar que fala com a LL2. Token do ledger, schemas Zod, mapper,
`SpaceDevsUnavailableError`, tratamento de `429`, backoff com jitter, circuit breaker.
`HttpTransport` e `FixtureTransport` atrás da mesma interface. Fixtures reais commitadas, mais os
casos adversariais mutados à mão.

*Aceite:* teste com clock falso prova que **nenhum caminho de código passa de 15 req/h** · o parser
valida as fixtures reais sem `as` e sem `any` · fixture com `net_precision` desconhecido cai em
`unknown`, nunca em `exact` · request de fixture entra no ledger como `source = 'fixture'` e não
conta no orçamento.

## Fase 2 — Backfill retomável ✅

`sync:backfill` com `--from-fixtures`, `--window`, `--max-pages`, `--force`. `SyncRun` como lock com
takeover. `sync_cursors`. Ingestão numa transação por página.

Ordem de execução: fixtures → sonda de 2 requests em produção → backfill real.

*Visível:* `SELECT count(*) FROM launches` subindo, e `/meta/sync` mostrando `coverage.fromNet`
andando para trás pelas décadas enquanto `budget.usedLastHour` nunca passa de 12.

*Aceite:*
- ✅ **7.971 lançamentos**; `SyncRun(backfill)` = `success`, `completedAt` = 2026-08-25 06:59:14Z
- ✅ **Rodar o backfill duas vezes não muda a contagem de linha em nenhuma tabela** — testado
- ✅ **Matar o processo no meio e reiniciar retoma no mesmo offset** — testado, e provado ao vivo:
  o backfill real ficou ~12 h parado num circuit breaker e retomou do offset exato ao ser
  reiniciado
- ✅ `count(*) FROM api_requests WHERE source='http'` — ledger nunca passou de 15/h em nenhuma
  janela móvel observada, mesmo sob concorrência com o cron
- ✅ Nossa contagem por operador bate com `agency_launch_attempt_count` (`BR-10`) — verificado
  contra 200 operadores, zero divergência
- ✅ Sonda de integridade pós-backfill: `remoteCount = localCount = 7.971`, `drift = 0`

*Achado operacional, corrigido no mesmo trabalho:* o primeiro passe de `delta` depois do backfill
completo ficou preso em `partial` por 3 dias seguidos, sem nenhum progresso — a marca d'água
partia de época e nunca esgotava dentro do teto de 5 páginas. Corrigido fazendo `delta` herdar o
`completedAt` do backfill como marca d'água inicial. Ver `docs/05-pipeline-de-dados.md`, "delta",
e `delta.service.spec.ts`.

## Fase 3 — API de leitura ✅

`GET /launches`, `/launches/:slug`, `/launches/next`, `/launches/timeline`, `/pads`, `/pads/:slug`,
`/facets`, `/meta/sync`. Pipes Zod, cache headers, interceptor de ETag.

*Aceite:* Swagger completo e `pnpm --filter @spacek/web typegen` gera e compila · nenhum endpoint de
lista devolve a entidade inteira · lançamento com `netPrecision: 'year'` devolve
`countdownMode: 'window'` · `orbitId=none` devolve a fatia desconhecida · `If-None-Match` devolve
`304` **sem executar query** · `year` junto de `from` devolve `CONFLICTING_FILTERS`.

## Fase 4 — Sync incremental e métricas derivadas ✅

As quatro lanes que faltam (`upcoming_near`, `delta`, `reconcile`, `dimensions`), scheduler com
`timeZone: 'UTC'`, retenção do ledger — **e a lane `derived` por completo**, incluindo as fórmulas
de `BR-01` a `BR-06` como funções puras com teste de números fixos. A decisão de escopo: quase
todo `provider_stats` é contagem mecânica (`decidedTotal`, `trailing365`, `activityState`,
`peakYear`...) que já usa as regras de `BR-01`/`BR-02` construídas na Fase 3 — só o `C` global do
Reliability (`BR-03`) tem complexidade real, e não vale abrir uma fase só para ele. `derived` sai
completo daqui; a Fase 5 fica inteiramente do lado de leitura.

**E a calibração:** rodar contra o corpus real, ajustar `RELIABILITY_PRIOR_WEIGHT`,
`RELIABILITY_MIN_CONCLUDED`, `MOMENTUM_MIN_BASE` e `PARTIAL_YEAR_MIN_ELAPSED`, e **gravar os
valores finais em [`03`](03-regras-de-negocio.md) no mesmo commit**, trocando `provisório` por
`definitivo`. ✅ Feito em 2026-08-27, contra o corpus completo (7.964 lançamentos): os quatro
valores estimados na Fase 0 se confirmaram corretos, nenhum precisou mudar — evidência registrada
em cada regra (`BR-03`, `BR-05`, `BR-06`, `BR-12`).

*Visível:* `/meta/sync` com toda lane verde e `integrity.drift = 0`; `provider_stats` populado.

*Aceite:*
- ✅ 24 h de cron sem nenhum `failed` — zero em 24h, verificado ao vivo
- ⚠️ pior hora móvel do ledger ≤ 6 — **10** nas últimas 24h, mas o número inclui as passagens
  manuais desta sessão (`reconcile` + `delta`) usadas para verificar o backfill recém-concluído;
  em regime normal sem intervenção manual a doc projeta média ≈4, pico 8 — revisitar depois de
  24h sem qualquer `sync:pass` manual
- ✅ lane morta no meio não deixa `running` pendurado depois do takeover — nenhuma lane presa
- ✅ **`delta` truncado no teto de páginas termina `partial` e NÃO avança a watermark** — testado
  com fixture devolvendo `count: 900`, **e observado ao vivo em produção**: o primeiro passe pós-
  backfill ficou `partial` por 3 dias seguidos sem perder nenhuma linha já upsertada, exatamente
  como o teste prevê. A causa raiz (marca d'água nunca aterrissada após o backfill) foi corrigida
  — ver nota na Fase 2
- ✅ Todo `BR-xx` de `BR-01` a `BR-06` tem função pura e teste
- ✅ **Nenhum operador com menos de 10 concluídos aparece com porcentagem em lugar nenhum** —
  verificado: 37 operadores sem score, todos com `n ≤ 8`
- ✅ O top 10 por atividade é plausível para quem acompanha o setor — verificado ao vivo:
  **SpaceX, CASC, Rocket Lab, Roscosmos, CAS Space, ULA, Russian Space Forces, China Rocket, Blue
  Origin, Arianespace**
- ✅ `momentum` e `cadence` vêm `null`, nunca `0`, abaixo dos pisos — confirmado ao vivo
- ✅ `derived` roda depois de qualquer lane que gravou linha, e recomputa `provider_stats` por
  inteiro — nunca incremental (`C` depende de todos os operadores)

## Fase 5 — Providers e Analytics (leitura) ✅

`derived` (Fase 4) já populou `provider_stats`. Esta fase é só o lado de leitura: `/providers`,
`/providers/:slug`, `/analytics/years`, `/analytics/orbits`, `/analytics/providers`, `/overview`.
Inclui `BR-12` (período parcial) como função pura — é a única regra de `01`-`12` que não tem
questão de lock-step com `derived`, porque é calculada na hora da leitura, não gravada.

*Aceite:*
- **`trailing12Months` exclui lançamento futuro** — testado com fixture de ano contendo futuros. É
  o número mais fácil de errar catastroficamente ✅ `overview.repository.spec.ts`
- Todo endpoint agregado carrega `meta.coverage` e `scope.launchCount` ✅
- `reliability: null` renderiza com `reliabilityBasis: 'insufficient_data'`, nunca `0` ✅
- `window=all` em `/providers` com `sort=reliability` devolve `CONFLICTING_FILTERS` (`BR-07`) ✅

**Nota de implementação — `window=all`:** reaproveita `ProviderStatsRepository.aggregateByProvider`
sem corte de janela (constante `EPOCH` em `providers.repository.ts`), em vez de uma segunda query
divergente. `reliability`, `momentum` e `cadence` saem sempre `null`/`insufficient_data` nesse
recorte — BR-07 proíbe o leaderboard all-time por qualidade, e nulificar por construção evita ter
dois caminhos de cálculo para a mesma métrica. `/analytics/providers` filtra o ranking padrão
(janela de 10 anos) pelos operadores presentes no recorte filtrado, em vez de recalcular `C` para
cada combinação de filtro — ver `analytics.service.ts`.

## Fase 6 — Home e Launches

Quebrada em cinco passos. O plano detalhado de frontend (movimento, scrollytelling, onde cada
técnica de scroll ganha lugar) foi acordado com o dono do projeto.

| Passo | Escopo | Estado |
|---|---|---|
| **6.0** | Fundação: Tailwind v4 · shadcn/ui · `next-intl` com `app/[locale]/` · cliente tipado · wrappers de `Intl` · cinco estados · shell com atribuição e banner de dado velho | ✅ |
| **6.1** | Identidade visual — proposta de `design.md`, aprovada pelo dono, virando tokens `@theme` | ✅ |
| **6.2** | Sistema de movimento: `Reveal`, `ScrollProgress`, `Parallax`, `Pin` + ADR | ✅ |
| **6.3** | Home — herói, contador, This Week, últimos 12 meses, barras por ano, top 10, resumo do mapa | ✅ |
| **6.4** | Launches — tabela, filtros na URL, cards em 360 px | ✅ |

> **Achado da 6.0, corrigido nela:** o Swagger não publicava schema de resposta nenhum —
> `components.schemas` vinha vazio e o `typegen` gerava 507 linhas sem uma única forma. O critério
> de aceite da Fase 3 ("typegen gera e compila") estava cumprido só na letra. Corrigido pelo
> [ADR 0011](adr/0011-contrato-publicado-por-zod.md); o contrato agora é Zod e o compilador prova
> que o retorno de cada endpoint casa com o que está publicado.

> **Achado da 6.3, corrigido nela:** `/overview.years` mostrava 2018–2039 em vez de 2007–2026. A
> causa é `analytics.years()` devolver todo ano com linha em `launches` — inclusive manifesto
> futuro esparso, já que a LL2 tem lançamento agendado até 2039 — e `overview.service.ts` fatiar os
> últimos 20 dessa lista cronológica sem antes descartar o que está no futuro. Corrigido filtrando
> `year <= now.getUTCFullYear()` antes do corte. Nenhum teste cobria essa composição antes (é glue
> code, não regra pura); a suite inteira (187 testes) continua verde depois do fix.

`next-intl` com `app/[locale]/` · hero com contador ciente de precisão · This Week · últimos 12
meses · barras por ano · tabela com filtros na URL · banner de dado velho · atribuição.

*Aceite:* lançamento de precisão anual **nunca** mostra segundos tickando · filtros sobrevivem ao
botão voltar · o banner aparece quando `/meta/sync` diz `stale` (testar congelando o sync) · toda
imagem exibe `credit` e link de licença, é hotlink e `unoptimized` · 360 px → desktop · nenhuma
chave de i18n crua na tela · EN e PT-BR completos.

> **Achado da 6.4, corrigido nela:** `formatCountry` (`lib/format/country.ts`) derrubava a página
> inteira com `RangeError` sempre que um filtro de país renderizava o sítio `"??"` — o código que a
> LL2 usa pra pad sem país conhecido (17 dos ~250 pads). O guard antigo só checava `length === 2`;
> `"??"` passa nisso mas não é uma região alpha-2 válida, e `Intl.DisplayNames.of()` **lança** nesse
> caso em vez de cair no `fallback: "code"` (que só cobre "bem formado mas sem tradução"). Corrigido
> com um regex de formato (`/^[A-Z]{2}$/`) antes de construir o `Intl`. Mesma sessão, mesmo bug de
> `NaN` da 6.3 reapareceu em `Pagination.tsx` (`format.number()` pré-formatado passado pra dentro de
> `{count, number}` do ICU) — o padrão a fixar: **nunca pré-formatar um valor antes de interpolar
> num placeholder `, number` do `next-intl`, ele já formata sozinho.**

## Fase 7 — Companies, Mission detail, Analytics ✅

Ranking com drill-down e o bloco `audit` · página da missão · analytics com os filtros e os três
gráficos.

*Aceite:*
- ✅ Cada gráfico carrega uma frase de uma linha verdadeira no dado (`analytics.years.claim`,
  `analytics.orbits.claim`, `analytics.providers.claim`), calculada só de números que a própria API
  devolve
- ✅ `reliability: null` renderiza como `Histórico insuficiente`, **nunca** `0%` — em Companies,
  na ficha do operador e no chart 3 do Analytics
- ✅ A fatia de órbita desconhecida é rotulada e visível, sempre fora do array agregado (`BR-11`)
- ✅ Gráficos legíveis em 360 px, rolando no próprio container (nunca o body) — `StackedYearBars`
  com `overflow-x-auto` para o histórico completo (1957–presente, sem corte de 20 anos como na
  Home)
- ✅ A ficha do operador mostra `C`, `m` e a janela (`ReliabilityAudit`, com a fórmula bayesiana de
  `BR-03` visível, não só o resultado)

**Pré-requisito de API:** `LaunchDetailResponseDto.rocket` ganhou `reusable`/`maidenFlight`
(`RocketDetailRef`, distinto do `RocketRef` compacto usado em lista) — dado já existia em
`rocket_configs`, extensão sem migration nem novo fetch da LL2. Ver `docs/04-api.md`.

**Achado, corrigido no mesmo trabalho:** a coluna do gráfico no scrollytelling do Analytics
(dentro de `Pin`) sofria "grid blowout" — crescia pro `min-width` do conteúdo largo (~70 anos) em
vez de respeitar a faixa `1fr` da grade, empurrando a coluna de texto pra fora da tela e criando
scroll horizontal no body. Corrigido com `min-w-0` explícito no `Pin` desta instância.

**Limite de verificação registrado:** a troca de estágio ativo do scrollytelling (`useActiveStep`)
não pôde ser observada via scroll programático nesta sessão — a aba do ambiente de automação
mantém `document.visibilityState: "hidden"`, e o Chromium suprime callbacks de
`IntersectionObserver` em conteúdo que considera em segundo plano. O hook em si já foi verificado
ao vivo, com scroll real, na Fase 6.2; esta página só o consome sem alterar seu miolo.

## Fase 8 — Launch Map e produção

Mapa SVG com filtros · `omittedWithoutCoordinates` exibido · acabamento de acessibilidade ·
`compose.prod.yaml` + Caddy · hardening (`read_only`, `cap_drop`, limites) · backup/restore ·
README em EN com screenshots.

**Lado do mapa — ✅.** `/[locale]/map`: `world-atlas` (110m) + `d3-geo` (`geoNaturalEarth1`) +
`topojson-client`, projetados no client component `LaunchMap.tsx` — zero request externo (ADR
0004). Filtros de ano, operador, país do sítio e status, estado na URL, mesmo padrão de
`LaunchFilters`/`AnalyticsFilters`. Cada pad é um `<circle role="button" tabIndex={0}>` focável —
`onFocus`/`onClick`/`Enter`/`Espaço` selecionam e atualizam um painel de detalhe (lançamentos,
último/próximo lançamento, operador mais ativo); anel de foco visível nos dois temas. Estilo do
mapa documentado em [`design.md`](../design.md#mapa-fase-8) (nenhuma seção existia antes desta
fase). `omittedWithoutCoordinates` (`BR-11`) é exibido sempre que > 0, **independente** de o
recorte filtrado ter algum pad com coordenada — um filtro pode bater só em sítios sem coordenada,
e isso não pode desaparecer. Verificado ao vivo: filtro, estado vazio (`year=1957&countryCode=AU`),
foco por teclado com o painel acompanhando, `/en` e `/pt-BR`, claro e escuro, 360 px sem rolagem
horizontal, `build` de produção gera `/en/map` e `/pt-BR/map` como SSG. Teste de UI real pendente:
nenhum lançamento no corpus atual bate a condição `omittedWithoutCoordinates > 0` — o caminho é
simples (`> 0` puro) mas não foi visto renderizado com dado real.

**Achado, não corrigido nesta fase — pré-requisito maior que o escopo sugere.** Não existe
`Dockerfile` para `api` nem `web`, e `compose.yaml` (dev) não define os serviços `api`/`web` — só
`postgres`. `docs/10-operacoes.md` já é concreto sobre hardening/backup/restore, mas descreve
`compose.prod.yaml` como um *overlay* sobre `compose.yaml`, o que pressupõe serviços que ainda não
existem na base. Produção (`compose.prod.yaml` + Caddy + hardening + backup/restore + screenshots
do README) continua **não iniciada**.

*Aceite:* os 250 pads plotam e os filtros compõem · Lighthouse acessibilidade ≥ 95 em toda rota ·
sem erro de console · sobe num VPS limpo com um comando · **com a LL2 desligada o site funciona
inteiro** e mostra a idade do dado · o ledger de produção não tem hora móvel acima de 15 ·
`/meta/sync` diz `dataSource: 'live'`, `staleness: 'fresh'`, `contractHealth: 'ok'`,
`coverage.isComplete: true`.

---

## Fora de escopo — decidido, não pendente

Massa de payload · custo por kg · astronautas · espaçonaves · estações espaciais · notícias ·
previsão de data de lançamento · detecção de anomalia · leaderboard all-time por operador · score
composto multi-sinal · autenticação e usuários · favoritos · notificações · segunda fonte de dados ·
Redis · BullMQ · Elasticsearch · ML e embeddings · globo 3D · materialized views.

Cada um tem justificativa em [`08-decisoes.md`](08-decisoes.md) ou em
[`03-regras-de-negocio.md`](03-regras-de-negocio.md).

## Backlog condicionado

A condição de ativação está escrita. Não é "algum dia".

| Item | Condição |
|---|---|
| Taxa de pouso de booster | O dado já existe em `llSuccessfulLandings`/`llAttemptedLandings`. Entra quando as quatro áreas do MVP estiverem fechadas |
| Estatística de slip observada | Exige uma linha de snapshot de `net` por futuro por dia — custa **zero** requests extra, o passe horário já traz o `net`. Quando entrar, é estatística observada, **nunca** previsão |
| Turnaround de pad | Só se o produto ganhar uma quinta pergunta |
| Materialized views | p95 de endpoint agregado > 200 ms (ADR 0010) |
| Token pago da LL2 | Só se o orçamento de 15/h virar gargalo real e medido |
| Página de foguete | Só se houver demanda de navegação por foguete. Hoje foguete é filtro e ref embutida |
