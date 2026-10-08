# SpaceK — Contrato de Trabalho

> Leia este arquivo antes de qualquer alteração no repositório. Ele tem precedência sobre
> suposições, hábitos e defaults de framework.

## O que é

**Space Intelligence.** Histórico completo de lançamentos espaciais vindo da Launch Library 2,
enriquecido com métricas derivadas próprias e apresentado como painel de análise.

```
Launch Library 2 → NestJS → PostgreSQL → regras puras → analytics → Next.js
```

Projeto de portfólio. O objetivo não é ser mais um site de countdown — é demonstrar a cadeia
inteira com qualidade de produto real. A tese, e o critério de corte de escopo:

> Não "qual é o próximo lançamento", mas **"explore o histórico, o mercado e as tendências dos
> lançamentos espaciais"**.

O produto responde a quatro perguntas, e toda decisão de escopo se justifica por uma delas:

| Pergunta | Área |
|---|---|
| 🚀 O que vem? | Home — próximo lançamento, esta semana |
| 🌎 O que existe? | Launches + Map — catálogo, filtros, mapa de sítios |
| 🏢 Quem é bom nisso? | Companies — ranking e ficha por operador |
| 📈 O que mudou? | Analytics — séries, distribuições, comparações |

Não tem uma quinta pergunta. Ideia nova vai para `docs/07-roadmap.md`, não para o MVP.

## Idiomas — não misturar

| Onde | Idioma |
|---|---|
| `docs/` | **PT-BR** |
| `README.md` | **EN** (porta de entrada de quem avalia o portfólio) |
| Código, identificadores, comentários, commits, nomes de arquivo | **EN** |
| UI | **EN + PT-BR**, alternável (`next-intl`) |

Comentário de código em português é bug de convenção. Documento em `docs/` em inglês também.

> **O dado da LL2 é só em inglês e permanece em inglês.** Nome de missão, `mission.description`,
> nome de provider e de pad não têm tradução e **não devem ser traduzidos**. O i18n cobre a
> moldura da UI e a formatação de número e data via `Intl`. Agente que tentar traduzir
> `mission.description` está errado. Detalhe em `docs/06-frontend.md`.

## Fonte da verdade

**`docs/03-regras-de-negocio.md` é a única fonte de fórmulas, pesos e limiares.**

- Nenhum número mágico no código. Todo limiar, peso ou fórmula referencia o ID da regra em
  comentário:
  ```ts
  const RELIABILITY_PRIOR_WEIGHT = 10; // BR-03
  ```
- Mudou um número? Atualiza a regra **primeiro**, o código depois. Nunca o inverso.
- Regra nova ganha ID novo. ID retirado nunca é reaproveitado.
- Regra marcada `provisório` pode ser recalibrada com dados reais — mas o valor final volta pro
  documento no mesmo commit.

## Restrições rígidas

Decisões já tomadas e registradas em `docs/08-decisoes.md`. **Não adicionar sem discussão
explícita com o dono do projeto:**

| Não adicionar | Porque a alternativa já resolve |
|---|---|
| Redis / memcached | O banco tem menos de 10 mil linhas; agregação é query ao vivo |
| BullMQ / Kafka / RabbitMQ | Agendamento é `@nestjs/schedule`, instância única, `SyncRun` como lock |
| Materialized views | `COUNT`/`GROUP BY` sobre 8 mil linhas é sub-milissegundo. Gatilho de revisão: p95 > 200 ms (ADR 0010) |
| ML, embeddings, pgvector | As métricas são determinísticas e explicáveis **por design** — é o diferencial do produto |
| Elasticsearch / Meilisearch | Busca é `pg_trgm` + `unaccent` |
| Segunda fonte de dados | Uma fonte, um contrato, um modo de falha (ADR 0001) |
| Microsserviços | Dois deployables: `api` e `web` |
| Tabela de usuários / auth | MVP não tem login. Estado de filtro vive na URL |
| Uma quinta área de produto | O escopo são as 4 perguntas acima |

Se uma tarefa parecer exigir um destes, o caminho é parar e perguntar — não introduzir.

## Leia antes de codar

| Tarefa | Leia |
|---|---|
| Qualquer coisa | este arquivo + `docs/00-produto.md` |
| Entender o sistema, ou mexer em mais de um módulo | `docs/01-arquitetura.md` |
| Fórmula, métrica, limiar, score | `docs/03-regras-de-negocio.md` |
| Schema, migration, índice | `docs/02-modelo-de-dados.md` |
| Endpoint novo ou alterado | `docs/04-api.md` |
| Sync, cron, cliente LL2, orçamento de request | `docs/05-pipeline-de-dados.md` |
| Qualquer UI | `docs/06-frontend.md` + `design.md` |
| "O que faço agora?" | `docs/07-roadmap.md` |
| "Por que é assim?" | `docs/08-decisoes.md` |
| Nomenclatura, testes, commits | `docs/09-convencoes.md` |
| Subir, migrar, fazer backup | `docs/10-operacoes.md` |

## Invariantes

Violar qualquer uma destas quebra o produto, não só o código:

1. **Nenhuma tela exibe precisão que o dado não tem.** Countdown tickando existe apenas para
   `net_precision ∈ {SEC, MIN, HR}`. Medido: **86 de 100** lançamentos futuros não têm precisão
   para isso — 37 têm precisão de *ano*. Contador de segundos para um lançamento cuja data é
   "2026" é o produto mentindo na primeira tela. `BR-08`
2. **Reliability e Success Rate cru nunca são duas métricas.** Um é o número, o outro é o insumo
   exibido ao lado dele. Ordenar pelo cru recria a armadilha de amostra pequena que a regra
   existe para resolver. `BR-03` `BR-04`
3. **Ausência de dado nunca chega à tela como `0`.** `null` esconde; `0` afirma. E
   `momentum = 0.0` é **valor**, diferente de `null` — a distinção tem teste próprio. `BR-11`
4. **Não existe leaderboard all-time por provider.** Identidade de agência é suja no histórico
   (`Roscosmos` / `Soviet Space Program` / `RVSN USSR` são ids distintos da mesma linhagem). O
   recorte histórico é por país do sítio e por família de foguete. `BR-07`
5. **Contador pré-agregado da LL2 nunca soma com derivado nosso.** São populações diferentes;
   dois números divergentes para a mesma pergunta na mesma tela destrói a credibilidade do
   resto. `BR-10`
6. **O `C` do Reliability vem da mesma população que o `n`, por query direta.** Prior de uma
   população aplicado a dado de outra é erro silencioso — não levanta exceção, só entrega número
   errado. `BR-03`
7. **Nenhum slot de massa de payload ou custo por kg.** Os campos não existem na LL2
   (`rocket.payloads` vem vazio). Não criar coluna, campo de API, filtro nem espaço na UI. `BR-15`
8. **Colunas espelho da LL2 nunca são editadas à mão.** Só o sync escreve nelas. Derivados são
   recalculados por inteiro, nunca corrigidos pontualmente.
9. **Toda tela que exibe dado da LL2 tem atribuição visível com link ativo.** É obrigação de
   licença, não enfeite. `BR-14`

## O orçamento de requests é uma restrição de primeira classe

A LL2 permite **15 requests/hora** para acesso anônimo, e `limit` máximo de **100** por página.
Isso não é detalhe de infra — é a restrição que determina a arquitetura de ingestão inteira.

- Nenhum caminho de código fala com `ll.thespacedevs.com` fora de `apps/api/src/spacedevs/`.
- O limiter é um **ledger persistido** (tabela `api_requests`), não um contador em memória. Um
  contador em memória reseta no restart e fura o orçamento sem ninguém perceber.
- `GET /meta/sync` expõe o orçamento consumido. É a prova auditável de que o teto é respeitado.
- `upcoming_near` roda a cada 15 minutos. Quatro slots/h são reservados no limiter para essa lane;
  volume espera sem bloquear leitura. Frescor operacional fica em `/meta/sync`, sem banner público.
- Backfill completo = ~93 requests ≈ 6 h. Roda **uma vez**, é retomável, e é idempotente.

Detalhe e aritmética em `docs/05-pipeline-de-dados.md`.

## Estrutura

```
SpaceK/
├── CLAUDE.md               ← este arquivo
├── AGENTS.md               ← symlink para CLAUDE.md
├── README.md               ← vitrine, em EN
├── design.md               ← sistema visual (mantido pelo dono)
├── docs/                   ← documentação do sistema, em PT-BR
│   └── adr/                ← decisões arquiteturais, incluindo as recusadas
├── compose.yaml
├── pnpm-workspace.yaml
└── apps/
    ├── api/                NestJS + Prisma
    └── web/                Next.js
```

## Comandos

```bash
pnpm install                            # raiz — instala os dois workspaces
docker compose up -d postgres           # banco local

pnpm --filter @spacek/api prisma migrate dev
pnpm --filter @spacek/api start:dev     # :3003
pnpm --filter @spacek/web dev           # :3002

pnpm --filter @spacek/api test          # regras puras, limiter, mapper
pnpm --filter @spacek/web typegen       # tipos a partir do Swagger da api

# ingestão — ver docs/05-pipeline-de-dados.md antes de rodar contra a LL2 real
pnpm --filter @spacek/api sync:backfill --from-fixtures   # dev, instantâneo, 0 requests
pnpm --filter @spacek/api sync:backfill                   # real, ~93 requests, ~6 h
pnpm --filter @spacek/api sync:pass --lane=upcoming_near  # um passe manual
```

## Convenções de código

- **TypeScript strict** nos dois apps. Sem `any` sem comentário justificando. Sem `as` para calar
  o compilador.
- **Toda entrada externa passa por Zod antes de ser usada.** Resposta da LL2 não é tipo
  confiável — é `unknown` até validar. Tipos derivados por `z.infer`, nunca escritos em paralelo
  ao schema.
- **Regras de negócio ficam em funções puras e testáveis**, isoladas de controller e Prisma:
  `apps/api/src/<módulo>/rules/`. Sem I/O, sem `Date.now()` interno — o instante entra como
  parâmetro, senão o teste com números fixos não existe.
- **Prisma para CRUD, `$queryRaw` para agregação.** A API de aggregate do Prisma não expressa
  window function nem percentil — não force.
- **Migration com SQL cru** para o que o Prisma não modela: extensões (`pg_trgm`, `unaccent`),
  índices GIN.
- **Nunca `SELECT *` implícito em lista.** Endpoint de lista devolve `LaunchSummary`, não a
  entidade inteira.
- **Commits em EN**, Conventional Commits com escopo (`api`, `web`, `db`, `docs`, `infra`).
- **Sem comentário que narra o óbvio.** Comentário existe para dizer *por que*, e para
  referenciar ID de regra.

## O que exige atualizar documentação junto

Mudança de código sem o documento correspondente no **mesmo commit** é o modo de falha mais caro
deste projeto — é o que faz o próximo agente implementar em cima de especificação errada.

| Mudou | Atualize junto |
|---|---|
| Fórmula, peso, limiar, constante de regra | `docs/03-regras-de-negocio.md` |
| Schema, índice, migration | `docs/02-modelo-de-dados.md` |
| Endpoint, query param, shape de resposta | `docs/04-api.md` |
| Cadência de cron, orçamento de request, lane de sync | `docs/05-pipeline-de-dados.md` |
| Página nova, estado novo, chave de i18n | `docs/06-frontend.md` |
| Decisão que muda arquitetura ou adiciona dependência estrutural | novo ADR em `docs/adr/` |
| Fase concluída ou escopo cortado | `docs/07-roadmap.md` |

## Como trabalhar aqui

- Fase por fase, na ordem de `docs/07-roadmap.md`. Cada fase tem critério de aceite — não avance
  sem cumprir.
- Terminou algo que contradiz um documento? Atualize o documento no mesmo commit. Documentação
  divergente é pior que documentação ausente.
- Em dúvida entre simples e completo: **simples**. Este projeto tem uma restrição explícita de
  não over-engineering, e ela é um requisito, não uma preferência.
