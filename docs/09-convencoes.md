# 09 — Convenções

## Idioma

**Documentação em PT-BR. Código em inglês.**

| Em inglês | Em português |
|---|---|
| Identificadores, tipos, funções | Tudo dentro de `docs/` |
| Nomes de tabela e coluna | Comentários que explicam *decisão de negócio* |
| Rotas de API e nomes de campo | — |
| Mensagens de commit | — |
| Comentários que explicam *código* | — |

Um comentário que explica **por que** uma regra de negócio existe pode ser em português, com o ID
da regra. Um comentário que explica **o que** uma linha faz é em inglês — ou, de preferência, não
existe.

## Estrutura

Módulo do NestJS **por recurso, não por camada**. `launches/` contém controller, service,
repository e mapper juntos. Não existem pastas `controllers/` ou `services/` na raiz.

```
apps/api/src/
├── spacedevs/       cliente LL2 — único ponto que fala com ll.thespacedevs.com
├── sync/            lanes, cursor, lock, cli
├── launches/        controller · service · repository · mapper · rules/
├── providers/
├── pads/
├── analytics/
├── overview/        composição da home
├── facets/
├── meta/            frescor, orçamento, cobertura
├── intelligence/    constants.ts — espelho das constantes de BR
├── prisma/
└── common/          filtro RFC 7807 · interceptors de cache e ETag · pipe Zod
```

```
apps/web/src/
├── app/[locale]/    rotas
├── components/
│   ├── ui/          shadcn — não editar à mão, regerar
│   └── ...          componentes do domínio
├── lib/             cliente de api · tipos gerados · hooks · formatadores
└── messages/        en.json · pt-BR.json
```

## Nomenclatura

| O que | Padrão | Exemplo |
|---|---|---|
| Arquivo TS (api) | `kebab-case.tipo.ts` | `reliability.rule.ts`, `launches.service.ts` |
| Arquivo de regra | `kebab-case.ts` dentro de `rules/` | `countdown-mode.ts` |
| Componente React | `PascalCase.tsx` | `CountdownClock.tsx` |
| Hook | `use` + `camelCase` | `useProviderRanking.ts` |
| Tabela | `snake_case` plural | `provider_stats` |
| Coluna | `snake_case` | `success_credit` |
| Campo Prisma | `camelCase` com `@map` | `successCredit Float @map("success_credit")` |
| Campo de API | `camelCase` | `successCredit` |
| Enum no banco | `snake_case` minúsculo | `partial_failure` |
| Constante | `SCREAMING_SNAKE` | `RELIABILITY_PRIOR_WEIGHT` |
| Chave de i18n | `namespace.subnamespace.chave` | `launch.countdown.windowOpen` |

Banco em `snake_case`, TypeScript e JSON em `camelCase`. A tradução é do Prisma, via `@map`. Não
vaza `snake_case` para a resposta da API nem `camelCase` para o SQL.

Números grandes usam separador: `MAX_RESPONSE_BYTES = 2_000_000`.

## TypeScript

- `strict: true`. Sem `any`. `unknown` + narrowing quando o tipo é genuinamente desconhecido.
- Sem `as` para calar o compilador. `as` só em type guard legítimo ou narrowing de literal.
- **Toda entrada externa passa por Zod antes de ser usada.** Resposta da LL2 **não** é tipo
  confiável — é `unknown` até validar.
- Tipos derivados de schema: `type Launch = z.infer<typeof launchSchema>`. Não escrever tipo e
  schema em paralelo.
- Tipos da API consumidos pelo web são **gerados do Swagger** e commitados. Nunca editados à mão.

> **`import type` numa classe que o Nest injeta quebra a DI em runtime, e nem o typecheck nem um
> teste que constrói a classe manualmente (`new Serviço(dep)`) detectam isso.** A DI do NestJS lê
> o metadata de tipo emitido em runtime (`design:paramtypes`) para saber o que injetar — um
> `import type` não emite esse metadata, então o parâmetro chega como `undefined` e o Nest erra
> com "Please make sure that the argument Function at index [0] is available", sem apontar a
> causa real. **Isto aconteceu de verdade**: `BackfillService` (Fase 2) e mais quatro serviços de
> sync (Fase 4) importavam `SpaceDevsClient` como `import type` — passou em toda a suíte de
> testes porque cada teste construía a classe com `new BackfillService(client, ...)` diretamente,
> nunca através do container do Nest. Só quebrou quando o `SyncModule` entrou no `AppModule` e a
> aplicação real tentou subir. A lição: **testar construindo a classe manualmente não prova que a
> injeção de dependência funciona** — só subir o app de verdade prova isso. A correção estrutural
> já existe (a isenção de `consistent-type-imports` nos sufixos injetáveis, ver `eslint.config.mjs`),
> mas essa regra só impede o ESLint de *exigir* `import type`; não impede alguém de escrever por
> hábito. Antes de considerar uma fase pronta, suba a aplicação de verdade (`start:dev` ou
> `node dist/main.js`) — não só `pnpm test`.

## Regra de negócio no código

As funções em `<módulo>/rules/` são **puras**: entrada → saída, sem I/O, sem acesso a banco, sem
`Date.now()`.

```ts
// certo — testável, reproduzível
function computeReliability(input: ReliabilityInput, corpus: CorpusStats): number | null

// errado — não testável sem banco, não reproduzível
async function computeReliability(providerId: number): Promise<number>
```

Buscar dado é responsabilidade do service. Calcular é da função pura. Persistir é do service.

**O instante entra como parâmetro.** Uma regra que chama `Date.now()` internamente não tem teste
com números fixos — e todas as regras de janela (`BR-05`, `BR-06`, `BR-12`) dependem do instante.

Todo peso e limiar sai de `intelligence/constants.ts`, espelhado em
[`03-regras-de-negocio.md`](03-regras-de-negocio.md#constantes-do-sistema), com o ID da regra em
comentário:

```ts
export const RELIABILITY_PRIOR_WEIGHT = 10; // BR-03
```

**Número mágico em meio a cálculo é bug.**

## SQL

- **Prisma para CRUD, `$queryRaw` para agregação.** A API de aggregate do Prisma não expressa
  window function nem percentil — não force.
- **Repository devolve contagem, não métrica.** `successCount`, `decidedTotal`, `trailing365` — a
  fórmula vive em `rules/`.
- **`count(tabela.id)`, nunca `count(*)`, em `LEFT JOIN`.** Sem match, `count(*)` devolve `1`.
- **Busca usa `<%` (`word_similarity`), nunca `%` (`similarity`).** Medido: `%` tem recall zero
  sobre os nomes longos da LL2. Ver [`02-modelo-de-dados.md`](02-modelo-de-dados.md).
- **Predicado de busca igual à expressão do índice** — `immutable_unaccent(name)`, senão o GIN é
  ignorado em silêncio.
- Nunca `SELECT *` implícito em lista. Endpoint de lista devolve `LaunchSummary`.

## Testes

Vitest nos dois apps. Arquivos `*.spec.ts` colocados **ao lado** do código.

**Obrigatório:** toda função em `rules/`, com os casos de borda listados em
[`03-regras-de-negocio.md`](03-regras-de-negocio.md#testes-obrigatórios). O rate limiter, com clock
falso. O mapper da LL2, contra fixture real.

**Testes de integração usam `TEST_DATABASE_URL`, nunca `DATABASE_URL`.** `apps/api/test/setup-env.ts`
sobrescreve `DATABASE_URL` incondicionalmente ao rodar vitest — nenhum spec, hoje ou escrito por
alguém no futuro, consegue se conectar ao banco de dev/produção por engano, e falha alto (erro
explícito) se `TEST_DATABASE_URL` não estiver configurado.

> **Isto já aconteceu, uma vez: um spec de integração de `sync/` correu `TRUNCATE` nas mesmas
> tabelas que um backfill real estava escrevendo ao vivo, e apagou ~1.400 linhas de progresso**
> — sem isolamento de banco entre teste e dev, o `beforeEach(truncateAll)` de um spec e o
> processo `sync:backfill` competiam pelas mesmas tabelas. O backfill é idempotente e retomável,
> então o dano foi só tempo e orçamento de request perdidos — mas a causa era estrutural, não um
> descuido pontual, e por isso a correção é a barreira em `setup-env.ts`, não uma checklist.

**`vitest.config.ts` tem `fileParallelism: false`, e não é detalhe de performance.** O Vitest
roda arquivos de spec em processos paralelos por padrão. Dois arquivos de integração fazendo
`TRUNCATE` nas mesmas tabelas do `TEST_DATABASE_URL` **ao mesmo tempo** produz deadlock real do
Postgres (`40P01`) — achado rodando a suíte inteira, não um arquivo isolado por vez, exatamente
por isso todo PR tem que rodar `pnpm test` sem filtro antes de abrir. Banco de teste por worker
seria a correção "mais rápida"; sequencial é a correção simples, e a suíte inteira ainda roda em
segundos neste tamanho de projeto.

**Recomendado:** mapper de resposta da API · parser de argumentos da CLI de sync.

**Não é objetivo:** cobertura ampla de e2e · teste de componente visual · percentual de cobertura
como meta. Cobertura alta em código sem lógica é ruído.

Fixture de teste é **dado real da LL2**, salvo em `__fixtures__/`, mais casos adversariais mutados
à mão a partir dele. Mock escrito do zero divergindo do shape real da LL2 é a forma mais comum de
teste verde com produção quebrada.

## Commits

Conventional Commits, em inglês:

```
feat(api): add bayesian prior to reliability score
fix(web): stop ticking countdown for year-precision launches
docs: update momentum floor in business rules
chore(deps): bump prisma to 7.10
```

Escopos: `api`, `web`, `db`, `docs`, `infra`.

**Mudança de regra de negócio e o documento correspondente vão no mesmo commit.** Código e `docs/`
divergindo é o modo de falha mais caro deste projeto — é o que faz o próximo agente implementar em
cima de especificação errada. A lista do que exige doc junto está em
[`../CLAUDE.md`](../CLAUDE.md#o-que-exige-atualizar-documentação-junto).

## Migrations

Prisma Migrate, uma por mudança lógica, nome descritivo em inglês:

```
create_dimensions_and_launches
add_search_indexes
create_provider_stats
```

Nunca editar migration já aplicada — criar nova. `migrate deploy` no caminho de produção, nunca
`migrate dev`.

Campo novo em `Launch` exige decisão explícita de backfill (próximo sync ou job dedicado?),
registrada no PR.

## Erros

**Backend:** exceção do NestJS + filtro global que serializa em RFC 7807. Nunca
`throw new Error('...')` cru num controller.

**Frontend:** error boundary por rota (`error.tsx`). Erro visível ao usuário sempre passa por
i18n — nunca a mensagem crua da API. Leitura é server-first, sem TanStack Query
([ADR 0012](adr/0012-leitura-server-first-sem-tanstack-query.md)).

## O que não fazer

- Chamar `ll.thespacedevs.com` fora de `spacedevs/`.
- Calcular métrica derivada numa query de leitura.
- Chamar `Date.now()` dentro de função em `rules/`.
- Somar contador da LL2 com número nosso (`BR-10`).
- Preencher campo faltante com valor derivado e exibir como se fosse real.
- Renderizar `null` como `0` (`BR-11`).
- Adicionar dependência que muda arquitetura sem ADR.
- Editar arquivo em `components/ui/` à mão — é gerado pelo shadcn, regerar.
- Texto visível hardcoded em componente.
- Formatar número ou data sem `Intl`.
- Avançar a watermark do `delta` depois de um passe truncado.
- Usar `.getFullYear()`/`.getHours()`/acessores locais de `Date` no backend. `TZ=UTC` é a convenção do processo, não uma garantia do runtime — um teste rodando numa máquina com outro fuso já pegou esse bug ao vivo. Sempre `getUTC*` ou `toISOString()`.
