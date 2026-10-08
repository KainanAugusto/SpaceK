# 01 — Arquitetura

## Contexto

Fonte única externa (Launch Library 2) com **teto de 15 requests/hora**, corpus pequeno
(~8 mil lançamentos), leitura muito mais frequente que escrita, e nenhum dado de usuário.

Essa combinação decide quase tudo: o banco é a fonte de verdade da leitura, a rede externa é
tocada só pelo sync, e o caminho de leitura **nunca** alcança a LL2.

## Estilo

Monólito modular, dois deployables, instância única.

```
                    ┌───────────────────────────────┐
                    │  ll.thespacedevs.com/2.3.0    │
                    └───────────────┬───────────────┘
                                    │  ≤ 15 req/h  (ledger + limiter)
                    ┌───────────────▼───────────────┐
                    │  spacedevs/                   │  único ponto de saída
                    │  client · zod · mapper        │
                    └───────────────┬───────────────┘
                                    │
                    ┌───────────────▼───────────────┐
                    │  sync/                        │  cron, lanes, cursor
                    │  backfill · incremental       │  SyncRun como lock
                    └───────────────┬───────────────┘
                                    │  upsert idempotente
                    ┌───────────────▼───────────────┐
                    │       PostgreSQL 16           │  fonte de verdade
                    └───────────────┬───────────────┘
                                    │
              ┌─────────────────────┼─────────────────────┐
              │                     │                     │
     ┌────────▼────────┐  ┌─────────▼────────┐  ┌─────────▼────────┐
     │  <mod>/rules/   │  │  repositories    │  │  meta/           │
     │  funções puras  │  │  $queryRaw       │  │  frescor, budget │
     └────────┬────────┘  └─────────┬────────┘  └─────────┬────────┘
              └─────────────────────┼─────────────────────┘
                    ┌───────────────▼───────────────┐
                    │  apps/api — NestJS + Swagger  │  :3003
                    └───────────────┬───────────────┘
                                    │  tipos gerados do Swagger
                    ┌───────────────▼───────────────┐
                    │  apps/web — Next.js App Router│  :3002
                    └───────────────────────────────┘
```

## Componentes

| Componente | Responsabilidade |
|---|---|
| `spacedevs/` | Falar HTTP com a LL2. Validar com Zod. Mapear para input do Prisma. Contabilizar e limitar requests. **Tipos da LL2 não saem desta pasta.** |
| `sync/` | Orquestrar as lanes de ingestão, manter o cursor, adquirir o lock, gravar `SyncRun`. Não contém regra de negócio. |
| `<módulo>/rules/` | Funções puras: entrada → saída. Toda fórmula de `03-regras-de-negocio.md`. Um arquivo por ID de regra. |
| `<módulo>/repository.ts` | SQL. Agregação com `$queryRaw`, CRUD com Prisma. Devolve contagens, nunca métricas calculadas. |
| `<módulo>/service.ts` | Compõe repository + rules. É onde o número derivado nasce. |
| `meta/` | Frescor, orçamento consumido, cobertura e contrato para operação; a UI declara amostra e data UTC. |
| `common/` | Filtro RFC 7807, interceptors de cache e ETag, pipe de validação Zod. |

## Regras de dependência

Estas são verificáveis por leitura e valem como critério de review:

1. **Só `spacedevs/` importa `ll.thespacedevs.com`.** Qualquer `fetch` para esse host fora dessa
   pasta é bug. Nenhum outro módulo conhece o formato de resposta da LL2.
2. **`rules/` não importa Prisma, não importa NestJS, não chama `Date.now()`.** O instante entra
   como parâmetro. Sem isso o teste com números fixos não existe.
3. **`repository/` não calcula métrica derivada.** Devolve `successCount`, `decidedTotal`,
   `trailing365` — nunca `reliability`. A fórmula vive em `rules/`.
4. **`controller/` não contém lógica.** Valida com Zod, chama o service, devolve.
5. **`sync/` não é importado por módulo de leitura.** A leitura não sabe que existe um sync.

## Onde vive regra de negócio

```
apps/api/src/
├── launches/rules/
│   ├── classify.ts             BR-01, BR-02
│   ├── countdown-mode.ts       BR-08
│   ├── awaiting-result.ts      BR-01
│   ├── hero.ts                 BR-09
│   └── success-rate.ts         BR-04
├── providers/rules/
│   ├── reliability.ts          BR-03
│   ├── momentum.ts             BR-05
│   ├── cadence.ts              BR-06
│   └── activity-state.ts       BR-06
├── analytics/rules/
│   └── partial-period.ts       BR-12
└── meta/rules/
    ├── staleness.ts            BR-13
    └── coverage.ts             BR-13
```

Puras, testadas com números fixos, uma por ID de regra. `success-rate.ts` vive em `launches/`
porque é um conceito de resultado de lançamento, e é importado por `providers/` e `analytics/` —
import cruzado de função pura é permitido e esperado.

## O caminho de leitura não alcança a LL2

Consequência de projeto, e a mais importante deste documento: **não existe passthrough.** Nenhum
endpoint busca dado na LL2 durante um request de usuário. Tudo que a API devolve sai do Postgres.

Isso significa que a indisponibilidade da LL2 é **estruturalmente incapaz** de gerar um 5xx. Não
existe tipo de erro `spacedevs-unavailable` no contrato ([`04-api.md`](04-api.md)) — e essa
ausência é a expressão em API de toda a política de degradação.

## Política de degradação

| Situação | Comportamento |
|---|---|
| LL2 fora por horas | Site funciona inteiro. `SyncRun` registra `FAILED`. `/meta/sync` reporta `staleness` |
| LL2 fora por um dia | Idem; data UTC segue verdadeira e `/meta/sync` informa `CRITICAL` |
| LL2 mudou o contrato | Zod rejeita, `contractHealth: 'DEGRADED'`, a lane falha, **nada é gravado pela metade** |
| Orçamento esgotado | O limiter **espera**; não falha, não estoura o teto |
| `429` recebido | Respeita `Retry-After`, registra no ledger, abre o breaker após 3 falhas seguidas |
| Postgres fora | `503` `DATABASE_UNAVAILABLE`. É o único modo de falha real da leitura |

Em nenhuma dessas situações um número ausente vira `0` na tela ([`BR-11`](03-regras-de-negocio.md)).

## Estado e concorrência

- **Instância única.** O ledger de requests é por banco e o limite da LL2 é por IP: a
  contabilidade só está correta enquanto um processo, num IP, usa aquele banco. Isso deixa de ser
  só sobre não duplicar cron e passa a ser **requisito de correção do orçamento**.
- **`SyncRun` é o lock.** Uma lane em `RUNNING` bloqueia outra da mesma lane. Lock parado além do
  timeout é assumido por takeover — processo morto não trava o sync para sempre.
- **`SYNC_ENABLED=false`** desliga todo cron, para rodar uma segunda instância só de leitura.

## Deploy

Dois containers de aplicação (`api`, `web`) mais Postgres. Local em `compose.yaml`; produção em
VPS com `compose.prod.yaml` + Caddy. Detalhe em [`10-operacoes.md`](10-operacoes.md).

O cron roda **dentro da api**, não como container separado — instância única, `@nestjs/schedule`,
sem worker. Um worker separado exigiria coordenação de lock entre processos, que é exatamente a
complexidade que o corpus de 8 mil linhas não justifica (ADR 0002).
