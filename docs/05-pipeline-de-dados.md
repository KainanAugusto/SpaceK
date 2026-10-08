# 05 — Pipeline de dados

O documento mais específico deste projeto. Tudo aqui sai de um número medido: **a Launch Library 2
permite 15 requests/hora para acesso anônimo.**

## Os limites, medidos

| Fato | Valor | Como afeta o desenho |
|---|---|---|
| Rate limit anônimo | **15 requests/hora** | Determina tudo abaixo |
| `limit` máximo | **100** (o servidor corta acima disso em silêncio) | Sempre pedir 100 |
| Total de lançamentos | **7.964** (7.603 concluídos + 362 futuros) | 80 páginas |
| Mais antigo | **Sputnik 1, 1957-10-04** | História completa é viável (ADR 0003) |
| Mirror `lldev` | **544 lançamentos** — dataset reduzido | Serve para dev, **não** para backfill |

### Modos de resposta, medidos com `limit=100`

| `mode` | Resultados | Tamanho | Traz provider/pad/mission/rocket? |
|---|---|---|---|
| `list` | 100 | 113 KB | **não** |
| `normal` | 100 | **1,0 MB** | **sim** |
| `detailed` | timeout em 40 s | — | (a `limit=50`: 2 MB, 20 s) |

**`mode=normal` é o modo do backfill.** Traz `pad.latitude/longitude` (float),
`pad.location.country`, `mission.orbit.abbrev`, `mission.type`, `mission.description`,
`launch_service_provider` e `rocket.configuration` — tudo que o produto precisa. **As dimensões
saem embutidas nas páginas de lançamento: não se gasta request separado** para pads, locations,
agencies nem orbits.

Duas ausências do `mode=normal`, ambas contornadas:

- `launch_service_provider.country` vem `null` (só existe em `detailed`). Irrelevante:
  `pad.location.country` vem completo, e o país do **sítio de lançamento** é a leitura correta
  para o produto ([`BR-07`](03-regras-de-negocio.md)).
- `rocket.configuration.total_launch_count` e irmãos vêm `null`. Resolvido pela lane `dimensions`.

### Campos de bônus no `mode=normal`

Saem de graça e habilitam duas coisas boas: `agency_launch_attempt_count` (+ `_year`),
`orbital_launch_attempt_count`, `pad_launch_attempt_count`, `location_launch_attempt_count`,
`failreason`, `launch_designator`, `webcast_live`.

1. **Oráculo de validação** — nossa contagem por operador comparada com
   `agency_launch_attempt_count`. Divergência = bug de pipeline ([`BR-10`](03-regras-de-negocio.md)).
2. **Detalhe editorial** — *"esta foi a 412ª tentativa da SpaceX"*, e `failreason` na página de
   uma missão que falhou.

### Filtros validados

Todos respondem: `last_updated__gte`, `net__gte`, `net__lte`, `status`, `lsp__id`,
`ordering=-last_updated`. É o que torna o sync incremental viável.

## O orçamento

15 requests/hora = 360/dia para gastar em tudo. Limite confirmado na [FAQ oficial da fonte](https://github.com/TheSpaceDevs/Tutorials/blob/main/faqs/faq_TSD.md).

### Seed único

| Lane | Requests |
|---|---|
| `backfill` — 80 páginas de `?limit=100&mode=normal` | 80 |
| `dimensions` — `/launcher_configurations/?limit=100&mode=detailed` (532 registros) | 6 |
| `dimensions` — `/agencies/?limit=50&mode=detailed` (350 registros) | 7 |
| **Total** | **93 ≈ 6,2 h a 15/h** |

Roda **uma vez**. É retomável e idempotente.

### Regime permanente

Atualizar a janela próxima a cada 15 minutos. O ledger reserva quatro slots por hora para
`upcoming_near`; lanes de volume param em 11/h e esperam a janela móvel abrir.

| Cron (UTC) | Lane | O que faz | Requests |
|---|---|---|---|
| `*/15 * * * *` | `upcoming_near` | `/launches/upcoming/?limit=100&mode=normal` — os 100 mais próximos | 4/h |
| `20 */3 * * *` | `delta` | `?last_updated__gte=<watermark>&ordering=last_updated&mode=normal&limit=100`, teto de 5 páginas | ≤5 |
| `40 4 * * 0` | `reconcile` | Sonda de contagem + re-varredura do ano corrente via `net__gte`/`net__lte` | ≤4 |
| `50 5 * * 0` | `dimensions` | Agencies + launcher configs, paginado com pausa | ~13, conforme a fonte |
| após qualquer lane que gravou | `derived` | Recomputa `provider_stats` | **0** |

Rotina ≈ 6 req/h · pico habitual 9 · folga habitual 6. `dimensions` pode atravessar a hora:
o limiter pausa o volume sem tomar a reserva da janela próxima. Retries também reservam slots.

**A lane `derived` custa zero requests.** Todo número de `BR-03` a `BR-09` é agregação sobre 8 mil
linhas locais. Consequência de produto: as métricas podem ser horárias sem custo nenhum.

**A história é imutável.** Só o futuro e o passado recente mudam — é por isso que o regime
permanente é tão barato comparado ao seed.

## O rate limiter é um ledger, não um contador em memória

Uma tabela `api_requests` reserva **uma linha por request antes de abrir a conexão**. Contagem e
reserva ocorrem numa transação com advisory lock do PostgreSQL: duas lanes não disputam o mesmo
slot. A resposta atualiza a reserva; HTTP 5xx não cria uma segunda linha. Se o processo morrer
depois do envio, a reserva ainda conta para o orçamento. Fixtures são registradas sem consumir o teto.

Isso não é sofisticação. Um contador em memória **reseta no restart** — e um deploy no meio do
backfill fura o teto sem ninguém perceber, porque a LL2 não avisa: ela só devolve `429`.

De graça, o ledger vira a **prova auditável** que `GET /meta/sync` expõe.

```
LL2_HOURLY_LIMIT=15        # inteiro 1–15, validado por Zod; acesso anônimo apenas
LL2_HOURLY_RESERVE=4       # reservados para os quatro passes/h de `upcoming_near`
```

| Situação | Comportamento |
|---|---|
| Orçamento disponível | Segue |
| Orçamento esgotado | **Espera** até o próximo slot. Não falha, não estoura |
| Reserva atingida por lane de volume | Backfill, delta, reconcile e dimensions esperam; `upcoming_near` continua |
| `429` recebido | Respeita `Retry-After`, grava no ledger, conta como falha |
| 3 falhas consecutivas | Circuit breaker aberto por 30 min; `breakerOpenUntil` no `/meta/sync` |
| Timeout | 30 s (medi 12–29 s em respostas grandes), com `AbortSignal` |
| Retry | Backoff exponencial com jitter, no máximo 3 tentativas |

> **O limite é por IP na LL2; o ledger é por banco.** A contabilidade só está correta enquanto
> **um processo, num IP,** usa aquele banco. A premissa de instância única deixa de ser só sobre
> não duplicar cron e passa a ser **requisito de correção do orçamento**. `SYNC_ENABLED=false` numa
> segunda instância.

> Testes com fixtures não consomem orçamento; acesso HTTP conserva o teto gratuito de 15/h.
> Plano autenticado exigiria configurar o transport e documentar um novo limite, fora desta versão.

### Verificação de aceite, tirada do próprio ledger

```sql
SELECT max(c) FROM (
  SELECT count(*) OVER (ORDER BY requested_at
                        RANGE BETWEEN interval '1 hour' PRECEDING AND CURRENT ROW) AS c
  FROM api_requests WHERE source = 'http') w;   -- tem que ser <= 15
```

## Backfill retomável

80 páginas, ~6 h de relógio. Tem que sobreviver a restart, deploy e `Ctrl-C`.

**Estado em `sync_cursors`** (uma linha, `lane = backfill`): `windowIndex`, `nextOffset`,
`completedAt`.

```
enquanto não completedAt:
  se orçamento disponível < LL2_HOURLY_RESERVE:  espera
  página ← GET /launches/?limit=100&offset=<nextOffset>&mode=normal&ordering=net
  para cada lançamento da página, numa transação:
      upsert dimensões embutidas (provider, rocket_config, location, pad, orbit)
      upsert launch por externalId
  nextOffset += 100
  grava cursor          ← DEPOIS do commit, nunca antes
  se página.next == null:  completedAt = now()
```

**Três propriedades que precisam de teste, não de esperança:**

1. **Idempotência.** Rodar o backfill duas vezes não muda a contagem de linha em nenhuma tabela.
   Garantida pelo `upsert` em `externalId` (`@unique`).
2. **Retomada.** Matar o processo no request 47 de 93 e reiniciar retoma no mesmo offset. O cursor
   é gravado **depois** do commit: no pior caso uma página é reprocessada, e reprocessar é
   inofensivo por (1).
3. **"Roda uma vez" é literal.** Chamar o comando de novo depois de `completedAt` preenchido é
   **no-op** — não lê o `nextOffset` persistido e sai pedindo mais páginas a partir dele. Achado
   rodando a CLI duas vezes à mão: sem essa guarda, a 2ª chamada avançava o cursor de 400 para 800
   usando o mesmo conjunto pequeno de páginas, sem relação alguma com o offset real. Em produção
   isso gastaria requests pedindo o que já foi coberto, indefinidamente a cada nova chamada.
   `--window=N` explícito ainda força um novo passe a partir do offset dado — é o único jeito de
   pedir mais dado de um backfill já completo.

`ordering=net` fixo: sem ordenação estável, paginar por `offset` sobre dado que muda pode pular ou
duplicar linha entre páginas.

## Sync incremental

### `upcoming_near` — a cada 15 minutos, 1 request

`/launches/upcoming/?limit=100&mode=normal`. Os ~100 lançamentos mais próximos são os que mudam
constantemente (status `tbd` → `go`, `net` remarcado). São quatro requests/hora quando a fonte
responde, sem nenhum consumo proporcional ao número de visitantes. O frontend atualiza leituras
locais a cada minuto enquanto a aba está visível; cache quente de 60 s e agregado de 300 s.

### `delta` — a cada 3 h, até 5 requests

`?last_updated__gte=<watermark>&ordering=last_updated&mode=normal&limit=100`.

**A marca d'água só avança quando o passe esgotou as páginas.** Se o passe parou no teto de 5
páginas ou por orçamento, o `SyncRun` fica `partial` e a watermark **não** se move.

Após uma longa interrupção, mais de 500 atualizações podem impedir o passe padrão de esgotar.
Há um comando de manutenção explícito: `sync:pass --lane=delta --max-pages=100`. Ele conserva
paginação ordenada, limite persistido, upserts idempotentes e watermark somente após exaustão.
O cron permanece com cinco páginas; o passe estendido roda com cron desligado, como um único
consumidor HTTP ativo. Esperar orçamento no processo de manutenção não bloqueia nenhuma leitura.

> Avançar a watermark depois de ler metade das linhas **perde dado para sempre, e nada levanta
> erro**. É o bug mais difícil de detectar deste pipeline e tem teste próprio: fixture devolvendo
> `count: 900` com teto de 5 páginas deve terminar `partial` e deixar a watermark intacta.

**Marca d'água inicial: `completedAt` do backfill, nunca época.** Se `delta` partisse de época no
primeiro passe depois de um backfill completo, precisaria esgotar ~8 mil linhas em janelas de 500
(`DELTA_MAX_PAGES × 100`) — e como um passe truncado nunca avança (regra acima), ficaria preso
reprocessando a MESMA janela para sempre, sem nunca progredir. **Achado em produção**: depois do
primeiro backfill completo, `delta` rodou `partial` 8 vezes seguidas ao longo de 3 dias, sempre
`pagesFetched: 5` / `rowsUpserted: 500`, sem nenhuma linha em `sync_cursors` para a lane — nenhum
progresso persistido nunca. A história até o instante em que o backfill terminou já está
integralmente coberta por ele, via um mecanismo diferente e comprovadamente exaustivo (paginação
por `net`, sem teto — `backfill.service.spec.ts`); `delta` não precisa reandar o mesmo caminho por
um mecanismo mais lento e capado. `DeltaService.defaultWatermark()` só cai em época se `backfill`
também nunca completou (dev com `--from-fixtures`, ou antes do seed em produção).

### `recent` — dentro do `delta`

Lançamentos dos últimos 30 dias mudam de status quando o resultado sai. O filtro
`last_updated__gte` já os captura — não precisa de lane própria, e uma lane que não precisa existir
é orçamento desperdiçado.

### `reconcile` — semanal, até 4 requests

Uma sonda `?limit=1` devolve o `count` da LL2. Comparado com o nosso: `integrity.drift`. Drift
diferente de zero em regime permanente significa que perdemos linha — e é o alarme para rodar um
`delta` mais fundo.

Mais uma re-varredura do ano corrente por `net__gte`/`net__lte`, que corrige linha antiga alterada
sem o `last_updated` ter mudado.

### `dimensions` — semanal, cerca de 13 requests

`/launcher_configurations/?limit=100&mode=detailed` (6) e `/agencies/?limit=50&mode=detailed`
(7). **`mode=detailed` é obrigatório em `launcher_configurations` — medido: sem ele, o endpoint não traz `total_launch_count`, `successful_launches`, `maiden_flight` nem `launch_cost`, que é exatamente o que essa lane existe para buscar.** É o que
preenche os contadores da LL2 (`llTotalLaunchCount`, `llConsecutiveSuccesses`,
`llSuccessfulLandings`) e os logos. Muda devagar; semanal é generoso.

Os volumes acima são medições, não tetos de paginação. Cada endpoint é percorrido até
`next=null`, incluindo novas páginas quando a fonte cresce. O progresso de cada página fica
em `SyncRun`; esperar orçamento mantém o mesmo passe em execução, sem reiniciar offsets.
Falha de rede ou restart pode repetir páginas no próximo passe semanal, com upserts
idempotentes. O cursor persistido é necessário para o backfill de várias horas, não para
esta coleta pequena.

### `derived` — depois de qualquer lane que gravou, 0 requests

Recomputa `provider_stats` **por inteiro**. Nunca incremental: `reliabilityC` depende de todos os
operadores ([`BR-03`](03-regras-de-negocio.md)). Segue a ordem de derivação obrigatória de
`BR-13`.

Custo sobre 8 mil linhas: dezenas de milissegundos. Não vale otimizar.

## Lock e concorrência

`SyncRun` é o lock. Uma lane em `running` bloqueia outra da mesma lane.

- **Takeover de lock parado:** `running` com `startedAt` mais antigo que 2 h é assumido, e o
  anterior marcado `failed`. Processo morto não trava o sync para sempre.
- **`status = partial`** significa "gravou parte, com integridade" — teto de páginas, orçamento
  esgotado ou breaker aberto. Não é falha, e o próximo passe continua de onde parou.
- **`status = failed`** significa "não gravou, ou gravou e abortou". Zod rejeitando é `failed` com
  `contractHealth: 'degraded'`.
- **Nada é gravado pela metade.** Cada página é uma transação.

## Desenvolver sem gastar orçamento

Três caminhos, em ordem de preferência:

**1. Fixtures — custo zero, é o default do dev.**

```bash
pnpm --filter @spacek/api sync:backfill --from-fixtures
```

Capturas reais em `apps/api/src/spacedevs/__fixtures__/`, commitadas: 3 páginas `mode=normal`, uma
de `launcher_configurations`, uma de `agencies`, mais casos adversariais mutados à mão
(`net_precision` desconhecido, `pad` sem coordenada, `mission` nulo, status discordando de `net`,
`image.credit` nulo). O `FixtureTransport` substitui o `HttpTransport` pela mesma interface — o
limiter, o mapper e o Zod continuam no caminho, só a rede sai.

Fixture gravada no ledger com `source = 'fixture'`, que **não conta** para o orçamento.

**2. Mirror `lldev` — para exercitar HTTP de verdade.**

```
LL2_BASE_URL=https://lldev.thespacedevs.com/2.3.0
LL2_HOURLY_LIMIT=1000
SYNC_DATA_SOURCE=DEV_MIRROR
```

> **O mirror tem 544 lançamentos, não 7.964.** Serve para validar cliente, paginação e mapper.
> **Não serve para backfill** nem para conferir número de produto. `SYNC_DATA_SOURCE` faz o
> `/meta/sync` declarar `dev_mirror`, para que dado de mirror nunca seja exibido como live.

**3. Produção, com teto baixo.**

```bash
pnpm --filter @spacek/api sync:backfill --window=1 --max-pages=2   # gasta 2 requests
```

Antes do backfill real. Confirma que o contrato bate com as fixtures.

## Degradação

| Situação | O que acontece |
|---|---|
| LL2 fora por horas | Site funciona inteiro sobre o Postgres. `SyncRun` `failed`. `staleness` sobe |
| LL2 fora por um dia | Idem; frescor e falha ficam em `/meta/sync`, mantendo a última base válida e a data de sincronização |
| Contrato mudou | Zod rejeita, `contractHealth: 'degraded'`, lane `failed`, **nada gravado pela metade** |
| Orçamento esgotado | Limiter espera. Nenhum erro de usuário |
| Breaker aberto | Lanes pulam; `breakerOpenUntil` visível no `/meta/sync` |

Em nenhuma dessas situações um número ausente vira `0` na tela
([`BR-11`](03-regras-de-negocio.md)), e em nenhuma delas a leitura devolve 5xx — o caminho de
leitura não alcança a LL2.

## Comandos

```bash
# dev — zero requests
pnpm --filter @spacek/api sync:backfill --from-fixtures

# sonda de produção — 2 requests
pnpm --filter @spacek/api sync:backfill --window=1 --max-pages=2

# backfill real — ~93 requests, ~6 h, retomável
pnpm --filter @spacek/api sync:backfill

# um passe manual
pnpm --filter @spacek/api sync:pass --lane=upcoming_near
pnpm --filter @spacek/api sync:pass --lane=delta
pnpm --filter @spacek/api sync:pass --lane=derived
```

`--force` ignora um lock `running` e é para uso manual consciente — não entra em script.
