# 02 — Modelo de dados

PostgreSQL 16 · Prisma · tabelas `snake_case` plural, campos TS `camelCase` com `@map`, todo
instante em `timestamptz(6)` e UTC.

## Dimensionamento — por que normalizar é a opção simples aqui

Medido na LL2:

| Tabela | Linhas |
|---|---|
| `launches` | **~7.964** (7.603 concluídos + 362 futuros) |
| `rocket_configs` | 532 |
| `providers` | 350 |
| `pads` | 250 |
| `locations` | 68 |
| `orbits` | ~20 |

O banco inteiro fica **abaixo de 10 mil linhas**. Duas consequências:

1. **Normalizar é mais simples, não mais complexo.** O rascunho original tinha `provider`,
   `rocket` e `location` como string dentro de `launches`. Com FK de verdade: nenhuma string
   repetida 8 mil vezes, nenhuma normalização de nome na query, `GROUP BY` do ranking trivial, e
   as páginas de drill-down por operador e por sítio saem de graça.
2. **Quase toda agregação é query ao vivo.** `COUNT`/`GROUP BY` sobre 8 mil linhas é
   sub-milissegundo. Não há materialized view no MVP (ADR 0010).

## Schema

```prisma
// ---------------------------------------------------------------- enums

enum LaunchStatus {
  go              // LL2 1
  tbd             // LL2 2
  tbc             // LL2 8
  hold            // LL2 5
  in_flight       // LL2 6
  success         // LL2 3
  failure         // LL2 4
  partial_failure // LL2 7
}

/// Precisão real do campo `net`. Governa a apresentação de toda data futura.
/// ATENÇÃO: `month` vem de `net_precision.abbrev = "M"`, `minute` de `"MIN"`.
/// Confundir os dois faz um lançamento a um ano de distância tickar segundos. BR-08
enum NetPrecision {
  second
  minute
  hour
  day
  month
  quarter_1
  quarter_2
  quarter_3
  quarter_4
  half_1
  half_2
  year
  unknown         // abbrev desconhecido ou nulo — nunca tica. BR-08
}

enum ActivityState {
  active          // último voo <= 365 dias
  dormant         // <= 1825 dias
  historical      // > 1825 dias
}

enum SyncLane {
  backfill
  upcoming_near
  delta
  reconcile
  dimensions
  derived
}

enum SyncStatus {
  running
  success
  partial         // gravou parte, teto de páginas ou orçamento atingido
  failed
}

enum RequestSource {
  http            // conta para o orçamento de 15/h
  fixture         // não conta — dev, custo zero
}

// ------------------------------------------------------------ dimensões

model Provider {
  id           Int      @id                        // id da LL2, estável
  slug         String   @unique
  name         String
  abbrev       String?
  type         String?                             // Government | Commercial | ...
  countryCodes String[] @map("country_codes")      // array: ESA/Arianespace é multinacional
  foundingYear Int?     @map("founding_year")
  parentName   String?  @map("parent_name")         // agency.parent, quando existe
  logoUrl      String?  @map("logo_url")
  wikiUrl      String?  @map("wiki_url")
  description  String?

  // Espelho dos contadores da LL2. NUNCA fundidos com derivados nossos. BR-10
  llTotalLaunchCount     Int? @map("ll_total_launch_count")
  llSuccessfulLaunches   Int? @map("ll_successful_launches")
  llFailedLaunches       Int? @map("ll_failed_launches")
  llPendingLaunches      Int? @map("ll_pending_launches")
  llConsecutiveSuccesses Int? @map("ll_consecutive_successes")
  llSuccessfulLandings   Int? @map("ll_successful_landings")
  llAttemptedLandings    Int? @map("ll_attempted_landings")

  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt DateTime @updatedAt      @map("updated_at") @db.Timestamptz(6)

  launches Launch[]
  stats    ProviderStats?

  @@index([slug])
  @@map("providers")
}

model RocketConfig {
  id           Int      @id                        // id da LL2
  slug         String   @unique
  name         String
  fullName     String   @map("full_name")
  variant      String?
  families     String[]                            // preserva linhagem onde o provider não. BR-07
  manufacturer String?
  active       Boolean?
  reusable     Boolean?
  maidenFlight DateTime? @map("maiden_flight") @db.Date
  wikiUrl      String?   @map("wiki_url")
  imageUrl     String?   @map("image_url")

  llTotalLaunchCount   Int? @map("ll_total_launch_count")
  llSuccessfulLaunches Int? @map("ll_successful_launches")
  llFailedLaunches     Int? @map("ll_failed_launches")

  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt DateTime @updatedAt      @map("updated_at") @db.Timestamptz(6)

  launches Launch[]

  @@map("rocket_configs")
}

model Location {
  id           Int     @id                         // id da LL2
  slug         String  @unique
  name         String
  countryCode  String? @map("country_code")        // valor único: onde o foguete saiu do chão
  countryName  String? @map("country_name")
  timezoneName String? @map("timezone_name")

  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt DateTime @updatedAt      @map("updated_at") @db.Timestamptz(6)

  pads Pad[]

  @@index([countryCode])
  @@map("locations")
}

model Pad {
  id         Int     @id                           // id da LL2
  slug       String  @unique
  name       String
  /// Nulo em plataformas marítimas e em alguns sítios históricos.
  /// (0,0) da fonte é tratado como ausência, não como Golfo da Guiné. BR-11
  latitude   Float?
  longitude  Float?
  locationId Int?    @map("location_id")

  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt DateTime @updatedAt      @map("updated_at") @db.Timestamptz(6)

  location Location? @relation(fields: [locationId], references: [id], onDelete: SetNull)
  launches Launch[]

  @@index([locationId])
  @@map("pads")
}

model Orbit {
  id            Int     @id                        // id da LL2
  name          String
  abbrev        String?
  celestialBody String? @map("celestial_body")

  launches Launch[]

  @@map("orbits")
}

// ------------------------------------------------------------------ fato

model Launch {
  id         String @id @default(uuid()) @db.Uuid
  /// `launch.id` da LL2 (uuid string). Chave de idempotência do sync.
  externalId String @unique @map("external_id")
  slug       String @unique

  name             String
  launchDesignator String? @map("launch_designator")

  net          DateTime     @db.Timestamptz(6)
  netPrecision NetPrecision @map("net_precision")
  windowStart  DateTime?    @map("window_start") @db.Timestamptz(6)
  windowEnd    DateTime?    @map("window_end")   @db.Timestamptz(6)

  status LaunchStatus

  providerId     Int? @map("provider_id")
  rocketConfigId Int? @map("rocket_config_id")
  padId          Int? @map("pad_id")
  orbitId        Int? @map("orbit_id")

  missionName        String? @map("mission_name")
  missionType        String? @map("mission_type")
  missionDescription String? @map("mission_description")
  /// Texto livre da LL2. Só é exibido em lançamento com status `failure`/`partial_failure`.
  failReason         String? @map("fail_reason")

  imageUrl          String?  @map("image_url")
  imageThumbnailUrl String?  @map("image_thumbnail_url")
  imageCredit       String?  @map("image_credit")
  imageLicenseName  String?  @map("image_license_name")
  imageLicenseUrl   String?  @map("image_license_url")
  /// `image.single_use = true` não pode ir para card de listagem. BR-14
  imageSingleUse    Boolean? @map("image_single_use")

  // Contadores que a LL2 entrega junto do lançamento. Servem de oráculo de
  // validação do pipeline e de detalhe editorial ("412ª tentativa"). BR-10/BR-15
  agencyAttemptCount     Int? @map("agency_attempt_count")
  agencyAttemptCountYear Int? @map("agency_attempt_count_year")
  orbitalAttemptCount    Int? @map("orbital_attempt_count")
  padAttemptCount        Int? @map("pad_attempt_count")

  programNames String[] @map("program_names")

  /// `last_updated` da LL2. Marca d'água da lane `delta`.
  llLastUpdated DateTime @map("ll_last_updated") @db.Timestamptz(6)

  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt DateTime @updatedAt      @map("updated_at") @db.Timestamptz(6)

  provider     Provider?     @relation(fields: [providerId],     references: [id], onDelete: SetNull)
  rocketConfig RocketConfig? @relation(fields: [rocketConfigId], references: [id], onDelete: SetNull)
  pad          Pad?          @relation(fields: [padId],          references: [id], onDelete: SetNull)
  orbit        Orbit?        @relation(fields: [orbitId],        references: [id], onDelete: SetNull)

  @@index([net])
  @@index([status, net])
  @@index([providerId, net])
  @@index([orbitId])
  @@index([padId])
  @@index([rocketConfigId])
  @@index([llLastUpdated])
  @@map("launches")
}

// --------------------------------------------------------------- derivado

/// Recomputada POR INTEIRO ao fim de cada sync que gravou linha.
/// Nunca incremental: `reliabilityC` depende de todos os operadores. BR-03
model ProviderStats {
  providerId Int @id @map("provider_id")

  decidedTotal        Int @map("decided_total")          // BR-01 CONCLUDED
  successCount        Int @map("success_count")
  failureCount        Int @map("failure_count")
  partialFailureCount Int @map("partial_failure_count")
  pendingCount        Int @map("pending_count")          // BR-01 UPCOMING, nunca somado
  attemptedTotal      Int @map("attempted_total")        // BR-01 ATTEMPTED

  successCredit Float @map("success_credit")             // `s` de BR-02, parcial vale 0,5

  trailing365 Int @map("trailing_365")
  previous365 Int @map("previous_365")

  successRateRaw Float? @map("success_rate_raw")         // BR-04, evidência, nunca ordena
  reliability    Float? @map("reliability")              // BR-03, null abaixo do piso
  momentum       Float? @map("momentum")                 // BR-05, null abaixo do piso
  cadence        Float? @map("cadence")                  // BR-06, null se inativo

  activityState ActivityState @map("activity_state")
  peakYear      Int?          @map("peak_year")          // BR-06, para `historical`
  peakYearCount Int?          @map("peak_year_count")

  firstLaunchNet DateTime? @map("first_launch_net") @db.Timestamptz(6)
  lastLaunchNet  DateTime? @map("last_launch_net")  @db.Timestamptz(6)

  // Auditoria: sem estes, um score na tela não pode ser explicado — `C` muda a cada run. BR-03
  reliabilityC Float    @map("reliability_c")
  reliabilityM Int      @map("reliability_m")
  windowStart  DateTime @map("window_start") @db.Timestamptz(6)
  computedAt   DateTime @map("computed_at")   @db.Timestamptz(6)

  provider Provider @relation(fields: [providerId], references: [id], onDelete: Cascade)

  @@index([reliability])
  @@index([trailing365])
  @@map("provider_stats")
}

// -------------------------------------------------------------- controle

model SyncRun {
  id   String   @id @default(uuid()) @db.Uuid
  lane SyncLane
  status SyncStatus

  startedAt  DateTime  @default(now()) @map("started_at")  @db.Timestamptz(6)
  finishedAt DateTime?                 @map("finished_at") @db.Timestamptz(6)

  requestCount Int @default(0) @map("request_count")
  pagesFetched Int @default(0) @map("pages_fetched")
  rowsUpserted Int @default(0) @map("rows_upserted")
  rowsFailed   Int @default(0) @map("rows_failed")

  error String?

  @@index([lane, startedAt(sort: Desc)])
  @@index([status])
  @@map("sync_runs")
}

/// Cursor do backfill e marca d'água do delta. Uma linha por lane.
model SyncCursor {
  lane SyncLane @id

  windowIndex Int?      @map("window_index")
  nextOffset  Int?      @map("next_offset")
  watermark   DateTime? @map("watermark") @db.Timestamptz(6)
  completedAt DateTime? @map("completed_at") @db.Timestamptz(6)

  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz(6)

  @@map("sync_cursors")
}

/// Última sonda de integridade da lane `reconcile`. Uma linha só (id=1),
/// sempre upsertada — não é histórico, é "o resultado mais recente".
model IntegrityProbe {
  id Int @id @default(1)

  remoteCount Int @map("remote_count")
  localCount  Int @map("local_count")
  drift       Int

  probedAt DateTime @map("probed_at") @db.Timestamptz(6)

  @@map("integrity_probes")
}

/// Ledger de requests. É o rate limiter E a prova auditável do orçamento.
/// Um contador em memória reseta no restart e fura o teto sem ninguém ver. BR-13
model ApiRequest {
  id          BigInt        @id @default(autoincrement())
  requestedAt DateTime      @default(now()) @map("requested_at") @db.Timestamptz(6)
  lane        SyncLane
  endpoint    String
  httpStatus  Int?          @map("http_status")
  durationMs  Int?          @map("duration_ms")
  source      RequestSource @default(http)

  @@index([requestedAt(sort: Desc)])
  @@index([source, requestedAt(sort: Desc)])
  @@map("api_requests")
}
```

## O que deliberadamente não existe

| Não armazenado | Por quê |
|---|---|
| Massa de payload, custo de lançamento | Não existem na LL2. `rocket.payloads` vem vazio. Slot proibido — `BR-15`, ADR 0005 |
| `leo_capacity`, `launch_mass` | Nulos na maioria. Nada pode depender deles |
| Astronautas, espaçonaves, estações | A LL2 tem; está fora das quatro perguntas do produto |
| Notícias, `info_urls` | Fora de escopo |
| URL de webcast | **`vid_urls` vem vazio em 400/400 lançamentos amostrados** — não existe fonte confiável de link de transmissão. `webcast_live` é booleano transitório ("está no ar agora"), não uma URL, e com sync horário seria quase sempre uma informação velha se exibida. Cortado antes de existir, não depois — mesmo critério de `BR-15` |
| `hashtag`, `weather_concerns`, `probability`, `infographic` | Não alimentam nenhuma tela |
| Tabela de usuário, sessão, favorito | Sem auth no MVP — ADR 0008 |
| Imagens (bytes) | Só a URL. Hotlink com crédito e licença — `BR-14` |
| Materialized views | ADR 0010. Gatilho de revisão: p95 > 200 ms |

## Migrations

Prisma Migrate, uma por mudança lógica, nome descritivo em EN. Nunca editar migration aplicada.

```
create_dimensions_and_launches
create_provider_stats
create_sync_control_and_ledger
add_search_indexes            ← SQL cru
```

### SQL cru

O Prisma não modela extensão nem índice GIN. Vai em migration escrita à mão:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- `unaccent` não é IMMUTABLE, e índice de expressão exige que seja.
CREATE OR REPLACE FUNCTION immutable_unaccent(text)
  RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
AS $$ SELECT public.unaccent('public.unaccent', $1) $$;

-- Busca tolerante a erro de digitação sobre o nome do lançamento
-- (o nome da LL2 já embute foguete e missão: "Falcon 9 | Starlink Group 12-5").
CREATE INDEX launches_name_trgm_idx
  ON launches USING GIN (immutable_unaccent(name) gin_trgm_ops);
```

### O operador de busca é `<%`, não `%`

**Medido com 40 mil linhas**, procurando `starlink` num corpus onde 10 mil linhas contêm a palavra:

| Predicado | Recall | Tolera typo (`starlnk`) | Usa o índice |
|---|---:|---:|---|
| `immutable_unaccent(name) % 'starlink'` | **0** | — | não |
| `'starlink' <% immutable_unaccent(name)` | **10.000** | **10.000** | **sim** — `Bitmap Index Scan` |
| `immutable_unaccent(name) ILIKE '%starlink%'` | 10.000 | **0** | não (seq scan) |

**`%` (`similarity`) tem recall zero neste dado, e isso não é ajuste de limiar.** O nome que a LL2
entrega é longo — `Falcon 9 Block 5 | Starlink Group 12-5`, 38 caracteres — e `similarity` compara
a **string inteira** contra os 8 caracteres da busca. A similaridade fica muito abaixo de qualquer
limiar utilizável. Um `%` aqui embarca uma caixa de busca que não acha nada.

**`<%` (`word_similarity`) é o operador correto:** ele pergunta "a busca é parecida com *algum
trecho* do alvo", que é exatamente a pergunta de uma caixa de busca. Recall completo, tolera erro
de digitação, e o planner escolhe o GIN.

```sql
-- certo
SELECT slug, name FROM launches
WHERE immutable_unaccent($1) <% immutable_unaccent(name)
ORDER BY word_similarity(immutable_unaccent($1), immutable_unaccent(name)) DESC,
         net DESC
LIMIT $2 OFFSET $3;
```

Detalhes que importam:

- **A ordem dos argumentos de `<%` e de `word_similarity` é `(busca, alvo)`** — não é comutativo.
  Inverter faz o recall cair.
- O limiar é `pg_trgm.word_similarity_threshold`, default `0.6`. Ajustar por sessão se necessário,
  e registrar o valor aqui.
- O desempate é `net DESC`: quem digita "starlink" quer os recentes. Não há termo de popularidade —
  o corpus não tem esse conceito.

> **A query tem que usar a mesma expressão do índice.** Índice em `immutable_unaccent(name)` com
> predicado em `name` cru faz o Postgres ignorar o GIN **em silêncio**. `EXPLAIN` confirmando
> `Bitmap Index Scan on launches_name_trgm_idx` é critério de aceite, não checagem posterior.

## Armadilhas de query

Quatro erros que este schema convida, e cada um já custou projeto:

1. **`count(providers.id)`, nunca `count(*)`, em `LEFT JOIN`.** Sem match, `count(*)` devolve `1`
   — e todo operador sem lançamento concluído reporta 1 lançamento fantasma com 0% de sucesso.
2. **Predicado de busca igual à expressão do índice, e com `<%` em vez de `%`.** Ver acima —
   `%` tem recall medido de **zero** neste dado.
3. **`pendingCount` nunca soma com `decidedTotal`.** São populações diferentes; exibir
   `412 voados · +7 planejados` — `BR-01`.
4. **Precisão vem do enum, não do `net`.** Um `net` com hora cheia (`12:00:00`) não significa
   precisão de segundo. A precisão é o que a LL2 declarou — `BR-08`.

## Backfill de campo novo

Campo novo em `Launch` exige decisão explícita de backfill (próximo sync ou job dedicado?),
registrada no PR. Como `mode=normal` já traz o grafo inteiro, quase sempre a resposta é "próxima
lane `delta` reescreve" — mas isso não é automático e precisa estar dito.
