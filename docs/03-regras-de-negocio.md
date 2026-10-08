# 03 — Regras de negócio

> **Este é o documento canônico.** Toda fórmula, peso e limiar do sistema vive aqui e em nenhum
> outro lugar.
>
> Regra no código sem `// BR-xx` referenciando este arquivo é bug. Número neste arquivo diferente
> do número no código é bug — e o arquivo está certo.

## Como ler

| Campo | Significado |
|---|---|
| **Status** | `definitivo` = não mexer sem discussão · `provisório` = limiar estimado, recalibrar com o corpus real e gravar o valor final aqui, no mesmo commit |
| **Origem** | `LL2` = campo espelhado da fonte · `derivado` = calculado por nós |

## Vocabulário da LL2 (2.3.0)

Medido durante o planejamento. As armadilhas são reais, não hipotéticas.

| Campo | Tipo | Armadilha |
|---|---|---|
| `status.id` | int 1–8 | **Pode discordar de `net`.** 1 em 100 futuros veio com status `Success` — `BR-01` |
| `net` | datetime | A precisão real está em outro campo, não no formato desta string |
| `net_precision` | **objeto** `{id,name,abbrev}`, **ou o objeto inteiro `null`** | **Não é string.** `M` = mês, `MIN` = minuto — `BR-08`. Medido em produção real (não no mirror): **99 de 100** lançamentos de 1957-1960 vêm com `net_precision: null` por inteiro, não só `abbrev` desconhecido dentro dele. Os dois casos mapeiam para o mesmo tier `unknown` |
| `window_start` / `window_end` | datetime | Pode ser uma janela de horas mesmo com `net` ao minuto |
| `last_updated` | datetime | Único sinal de frescor por linha; marca d'água do delta |
| `launch_service_provider.country` | **array** na 2.3.0 | Era string na 2.2.0. Todo exemplo velho da internet quebra |
| `rocket.configuration.families[]` | lista | Estável em 69 anos — é o que salva o recorte histórico, `BR-07` |
| `rocket.payloads` | lista | **Sempre vazia.** Não existe massa de payload — `BR-15` |
| `launch_cost`, `leo_capacity` | número \| null | **Nulos na maioria** — `BR-15` |
| `mission.orbit` | objeto \| null | Nulo em fração relevante do histórico → fatia `Unknown` obrigatória, `BR-11` |
| `pad.latitude` / `longitude` | número \| null | `(0,0)` é ausência, não Golfo da Guiné — `BR-11` |
| `image` | **objeto** | `credit` vem `null` com frequência; atribuição é licença — `BR-14` |
| `agency_launch_attempt_count` | int | Contador da LL2 — oráculo de validação, nunca insumo — `BR-10` |
| qualquer campo string opcional | string \| null | **A LL2 não é consistente entre si sobre o que significa "sem valor".** Dado recente usa `""`: medido em `variant` (103/400), `wiki_url`, `abbrev`, `timezone_name`. Dado histórico (1957-1960) usa `null` de verdade: medido em `failreason` (85/100, produção real — o mirror não expõe isto). Todo campo string opcional do schema Zod aceita os dois e trata ambos como `null` antes de validar — sem isso, `.url()` rejeita `""` e `.string()` rejeita `null` com erro de contrato falso |

---

## BR-01 — Classificação e elegibilidade

**Status:** definitivo · **Origem:** derivado

O predicado que todas as outras regras consomem. **`status` e `net` precisam concordar**; nenhum
dos dois é confiável isolado.

```
COUNTED    = net IS NOT NULL
ATTEMPTED  = status ∈ {success, failure, in_flight, partial_failure}  AND  net <  now()
CONCLUDED  = status ∈ {success, failure, partial_failure}             AND  net <  now()
UPCOMING   = status ∈ {go, tbd, tbc, hold}                            AND  net >= now()
ORPHAN     = COUNTED  AND NOT (ATTEMPTED OR UPCOMING)
```

| Consumidor | Conjunto |
|---|---|
| Reliability (`BR-03`), Success Rate cru (`BR-04`) | `CONCLUDED` |
| Momentum (`BR-05`), Cadence (`BR-06`), contagem do operador | `ATTEMPTED` |
| Herói (`BR-09`), lista de próximos, lado futuro da timeline | `UPCOMING` |
| Mapa, lado passado da timeline | `COUNTED` |
| **Nada** | `ORPHAN` |

**Órfãos existem e não se consertam.** Medido: 1 em 100 futuros veio com status `Success` (dado
velho vazado). O inverso — `net` no passado com status ainda `go`/`tbd` — são linhas nunca
resolvidas na fonte. Heurística para "corrigir" inventaria resultado. Órfãos vão para
`dataHealth.orphanCount` em `GET /meta/sync`, porque a **quantidade** deles é o alarme de que o
contrato da LL2 mudou.

**Lançamento futuro não conta na contagem do operador.** Com precisão de ano em 37% dos futuros,
misturar plano com voo é ranquear por press release. Exibição: `412 voados · +7 planejados`,
separados, nunca somados.

**`isAwaitingResult`** = `net` já passou e o status continua `go`/`tbd`/`tbc`/`hold`. É o campo
que impede um lançamento atrasado de renderizar como falha enquanto a LL2 está fora. Calculado no
servidor, nunca derivado no frontend.

**Operador nulo** sai das estatísticas por operador; permanece nos agregados global, de país e de
família.

**Quebra se violado:** um `net` futuro com status `success` entra no denominador do Reliability e
infla o score de quem tem dado sujo.

---

## BR-02 — Crédito de resultado e composição dos percentuais

**Status:** definitivo · **Origem:** derivado

Duas metades que **não podem ser confundidas**.

```
CRÉDITO (numerador de BR-03 e BR-04):
  success           → 1,0
  partial_failure   → 0,5      PARTIAL_FAILURE_CREDIT
  failure           → 0,0
  in_flight         → fora do numerador E do denominador

  s = Σ crédito sobre CONCLUDED
  n = |CONCLUDED|

PERCENTUAIS DO BLOCO Launch Statistics:
  por CONTAGEM de status, não por crédito
  successPct + partialPct + failurePct = 100      (invariante)
```

**Parcial vale 0,5.** O veículo voou e entregou algo fora do nominal (órbita errada, inserção
degradada). Sucesso cheio esconde risco real; perda total exagera. Meio crédito mantém
`s ∈ [0, n]` e não altera uma linha da fórmula bayesiana. São ~1% do corpus — a escolha quase não
move agregado, mas sem estar escrita o número é inauditável.

**`in_flight` não é resultado.** Decolou (conta em `ATTEMPTED`), o resultado ainda não existe
(fora de `CONCLUDED`).

**Quebra se violado:** se o bloco de percentuais usar crédito, as três fatias somam 100 sem serem
contagens, e a tela contradiz a tabela da própria página.

---

## BR-03 — Reliability Score

**Status:** definitivo, incluindo `m` e piso · **Origem:** derivado

Única métrica de qualidade do sistema. Escala 0–100, uma casa decimal. Média bayesiana ponderada
sobre `CONCLUDED` na janela de `BR-07`.

```
                 n                  m
Reliability = ( ─────  · (s/n)  +  ─────  · C )  × 100
                n + m              n + m

s = crédito de sucesso somado             (BR-02)
n = |CONCLUDED| na janela de BR-07        (BR-01)
m = RELIABILITY_PRIOR_WEIGHT = 10
C = crédito médio de sucesso do corpus, MESMA janela e MESMO predicado de n
```

### Por que encolher para `C`, e não Wilson nem Laplace

| Correção | 3/3 | 60/65 | 400/410 | Veredito |
|---|---:|---:|---:|---|
| Laplace add-1 | 80,0 | 92,5 | 97,3 | **recusado** |
| Wilson LB 95% | ~44 | ~83 | ~96 | **recusado** |
| **Bayesiano → `C`** | 96,9 | 92,8 | 97,5 | **escolhido** |

**Wilson** é o estimador certo para *ordenar* e um número péssimo para *exibir*: ele diz que a
Rocket Lab, com 60 de 65 voos, tem confiabilidade **83**. Não tem — tem 92,3, e o 83 é uma
afirmação sobre a nossa ignorância, não sobre o foguete. Um estreante 3/3 aparecendo como **44**
ao lado do nome de uma empresa real é indefensável numa tela.

**Laplace** encolhe para 50%, não para a taxa do setor: joga um 3/3 impecável para **80,0**,
*abaixo* da média da indústria (~96%). Punir histórico perfeito por ser novo, empurrando para
baixo da média, é o contrário do correto — a melhor estimativa a priori para um foguete
desconhecido não é 50%, é a taxa base do setor.

Encolher para `C` é também o **mesmo estimador do `BR-01` do GameStats e da Regra 1 do
Filmetriks**: um modelo mental para os três projetos do portfólio, onde só muda de onde vem o `C`.

### `C` vem da mesma população que `n`

Por **query direta**, no passo 2 da ordem de derivação — nunca lido da tabela `provider_stats`
que só será reescrita no fim. Ler `C` da tabela faz o score de hoje usar o `C` de ontem, e isso
**não levanta erro nenhum**. Prior de uma população aplicado a dado de outra é erro silencioso.

### Piso de visibilidade

```
n < RELIABILITY_MIN_CONCLUDED (10)  →  reliability = null
```

`null` sai do ranking de confiabilidade, permanece no ranking de contagem, e a ficha exibe o cru
de `BR-04`. **Nunca `0`, nunca `—`** (`BR-11`). O campo `reliabilityBasis` acompanha:
`smoothed` | `insufficient_data`.

**Prior e piso resolvem metades diferentes.** O prior corrige o estimador entre `n≈10` e `n≈50`;
o piso resolve o que nenhum prior resolve — média posterior **nunca** coloca 3/3 abaixo de 60/65,
para nenhum `m`.

**Propriedade deliberada:** `RELIABILITY_MIN_CONCLUDED = RELIABILITY_PRIOR_WEIGHT = 10`. No
limiar exato, o prior carrega **metade** do peso. Não é coincidência — é a mesma decisão sobre "o
que conta como amostra confiável" vista de dois ângulos.

### Tabela trabalhada

`C = 0,96` · `m = 10` · valores ilustrativos.

| Operador | s/n | Cru | Conta | Encolhido | Exibido |
|---|---|---:|---|---:|---|
| ULA | 158/160 | 98,8% | `167,6 / 170` | **98,6** | 98,6 |
| SpaceX | 400/410 | 97,6% | `409,6 / 420` | **97,5** | 97,5 |
| Rocket Lab | 60/65 | 92,3% | `69,6 / 75` | **92,8** | 92,8 |
| Estreante | 3/3 | **100%** | `12,6 / 13` | 96,9 | **sem score** (piso) |
| Defunto | 1500/1600 | 93,8% | `1509,6 / 1610` | 93,8 | **sem score** (fora da janela) |
| Estreante | 0/2 | 0% | `9,6 / 12` | 80,0 | **sem score** (piso) |

Duas coisas que a tabela prova: o piso está trabalhando (sem ele o estreante 3/3 ficaria em 3º,
acima da Rocket Lab — matematicamente correto e ruim como produto), e o prior é irrelevante onde
deveria ser (com `n=1600`, qualquer `C` entre 0,90 e 0,99 devolve 93,8).

### Calibração contra o corpus real (2026-08-27)

`m = 10` e piso `= 10` rodados contra os 7.964 lançamentos completos, janela de `BR-07`:
56 operadores com atividade nos últimos 10 anos, 19 com score (`n ≥ 10`), 37 sem (`n` máximo entre
os sem-score foi 8 — nenhum vazamento do piso). `C` (crédito médio global) = **95,05%**. Scores
variam de **83,4 a 99,3**, média 94,3, mediana 95,0 — comprime na faixa prevista, sem esticar.

O caso mais informativo do corpus real: **LandSpace**, `8/11` (72,7% cru) → **83,4** encolhido —
puxado para cima por `C`, exatamente o comportamento que a tabela ilustrativa do início desta
regra previa para um operador pequeno com resultado abaixo da média do setor. Nenhum ajuste de
`m` ou do piso foi necessário; os valores estimados na Fase 0 já estavam corretos.

Detalhe que vale registrar: o estreante 3/3 encolhido dá **96,9** — exatamente o número que o
esboço original atribuía à SpaceX. Um valor que parece autoritativo pode estar descrevendo três
voos.

### Consequências aceitas — não são bugs

- **Os scores comprimem em ~90–99.** A indústria acerta ~96% das vezes. Não "corrigir" esticando
  a escala: a compressão **é** a informação.
- **Operador fora da janela de `BR-07` não tem Reliability.** Tem registro histórico cru por
  `BR-04`. Um score, uma população.

### Auditabilidade

`provider_stats` persiste `reliabilityC`, `reliabilityM`, `windowStart` e `computedAt`. Sem isso
um score na tela não pode ser explicado, porque `C` muda a cada run. A ficha do operador mostra a
aritmética inteira, e `GET /providers` devolve `globalSuccessRate` para a UI poder dizer para
onde todo mundo está sendo encolhido.

---

## BR-04 — Success Rate cru é evidência, nunca ranking

**Status:** definitivo · **Origem:** derivado

```
successRateRaw = s / n × 100        -- mesma população de BR-03
```

Exibido **junto** do Reliability, como `400/410 · 97,6%`, rotulado como cru. **Proibido** ordenar,
ranquear ou filtrar por ele.

O esboço original mostrava 96,9 nas duas métricas. Não são duas métricas — é uma métrica e o
insumo dela, e a colisão se resolve rebaixando o cru, não inventando um composto.

**Proibido compor Reliability de vários sinais** (recência, streak, foguete ativo) para
"diferenciar" do cru. Isso troca um número reproduzível no papel por pesos inventados que ninguém
valida, e mata o ativo mais forte do projeto: a ficha do operador que mostra a conta.
**A explicabilidade é o produto.**

Para operador grande os dois números quase coincidem (97,5 vs 97,6). **Isso é correto e deve
aparecer**, não ser escondido. A divergência surge onde deve: em `n` pequeno.

Operador `historical` (`BR-06`) exibe apenas `BR-04` mais os anos de atividade — nunca um
Reliability.

---

## BR-05 — Launch Momentum

**Status:** definitivo, incluindo o piso · **Origem:** derivado

```
atual = |ATTEMPTED| em [now − 365d, now)
base  = |ATTEMPTED| em [now − 730d, now − 365d)

momentum = (atual − base) / base

Elegível somente se  base >= MOMENTUM_MIN_BASE (6)      -- piso apenas no DENOMINADOR
```

### O argumento de granularidade

> Com base `B`, o momentum só pode assumir valores `k/B − 1` para `k` inteiro. A resolução é
> `1/B`. Para **`−4%` ser um valor possível**, é preciso `B ≥ 25`.
> A ULA voa da ordem de **3 a 8** vezes por ano. Em `B = 5`, a menor variação não-nula é **±20%**.
> **O `↓4%` do esboço original não é impreciso — ele não existe no reticulado.**

### Janela de 365 dias, não 90

| Critério | T365 vs P365 | 90d vs 90d anterior |
|---|---|---|
| Amostra por operador | SpaceX ~140, Rocket Lab ~45, ULA ~5 | SpaceX ~33, Rocket Lab ~11, ULA ~1 |
| Operadores exibíveis | ~8–10 | 2–3 |
| Sazonalidade de campanha | cancelada por construção | não cancelada |

O universo inteiro tem ~250 lançamentos/ano. Uma janela de 90 dias contém ~62 lançamentos
**somando todos os operadores** — não é "mais viva", é mais vazia. A sensação de vida vem do
countdown (`BR-09`) e da timeline, que é onde ela pertence.

As janelas são **rolantes, ancoradas em `now`**, recomputadas a cada sync.

### Regras de valor

| Caso | Resultado |
|---|---|
| `base < 6` | `null` — linha **oculta**, nunca `0`, nunca "estável" |
| `base = 0` | `null` — nunca `+∞`, nunca `+1000%` |
| `base = 8, atual = 0` | **`−1.0` (−100%)** — real, e é a informação mais importante que a métrica dá |
| `base = 6, atual = 6` | **`0.0`** — é **valor**, não ausência. `0.0 ≠ null` é teste obrigatório |

**Piso só no denominador** para que o caso "operador parou de voar" sobreviva. Suprimir isso
esconderia o único caso dramático que a métrica captura.

### Apresentação

Seta + percentual **inteiro** (nunca decimal) + **as duas contagens cruas** (`45 vs 38`). Em
`B=6` a resolução é 16,7 pontos; a correção não é subir o piso (o que esvaziaria a seção) — é
exibir os insumos e deixar o leitor julgar. A barra é limitada a ±100% só para layout; o valor
exibido não é limitado.

Momentum é claim de **direção** e vive no grupo "volume" da UI. **Nunca apresentado como sinal de
qualidade.**

### Calibração contra o corpus real (2026-08-27)

`MOMENTUM_MIN_BASE = 6` contra os operadores `active` da janela de `BR-07`: 8 de 28 com momentum
visível, 20 ocultos por `previous365 < 6` (a maioria de operadores comerciais chineses recentes —
LandSpace, CAS Space, China Rocket — com histórico de 12 meses ainda curto). A proporção alta de
ocultos **não é falha de calibração** — é o argumento de granularidade desta regra funcionando
como desenhado: um operador com `previous365 = 3` não tem resolução para dizer nada sobre direção
sem inventar precisão, e mostrar um número ali seria exatamente o erro que o piso existe para
impedir. Nenhum ajuste no piso.

---

## BR-06 — Launch Cadence e estado de atividade

**Status:** definitivo, incluindo os limiares de `active`/`dormant`/`historical` · **Origem:** derivado

```
cadence = |ATTEMPTED em [now − 365d, now)| / 12        -- lançamentos por mês
```

Média all-time é sem sentido para quem operou entre 1965 e 1975 — e também para a SpaceX, cuja
década de um voo por ano diluiria a década atual de doze por mês. A janela de 365 dias resolve os
dois casos com a mesma regra.

| Estado | Predicado (`d` = dias desde o último `ATTEMPTED`) | Cadence | A ficha mostra |
|---|---|---|---|
| `active` | `d <= 365` | valor | `11,7/mês` |
| `dormant` | `365 < d <= 1825` | `null` | `contagem · último voo em AAAA` |
| `historical` | `d > 1825` | `null` | `contagem · AAAA–AAAA · pico: N em AAAA` |

- **`attempted365 = 0` → `cadence = null`**, jamais `0,0/mês`. Um `0,0` ao lado de "Soviet Space
  Program" é afirmação falsa sobre um programa de mais de mil lançamentos.
- **Para `historical`, a figura honesta é o pico**, não a média: `max` de contagem por
  ano-calendário, com o ano. "Pico: 108 em 1979" é fato verificável; "média de 9,2/mês desde
  1957" é ruído dividido por 69.
- **`cadence < 1,0` exibe contagem absoluta**: `5 lançamentos em 12 meses`, não `0,4/mês`.
  "0,4 lançamentos" não é unidade que alguém pense.

Ranking serve `active` por padrão.

### Calibração contra o corpus real (2026-08-27)

Distribuição real dos 65 operadores com linha em `provider_stats`: 28 `active`, 20 `dormant`,
17 `historical`. As três faixas têm população significativa — nenhuma vazia, nenhuma
dominando a ponto de esvaziar a distinção. Nenhum ajuste em `ACTIVE_MAX_DAYS_SINCE_LAST` (365)
nem `DORMANT_MAX_DAYS_SINCE_LAST` (1825).

---

## BR-07 — Identidade de operador: janela de 10 anos

**Status:** definitivo · **Origem:** derivado

```
PROVIDER_RANKING_WINDOW_YEARS = 10

todo ranking de operador (BR-03, BR-04, BR-05, BR-06, contagem) usa
apenas ATTEMPTED com net >= now() − 10 anos
```

`Roscosmos`, `Soviet Space Program` e `RVSN USSR` são `agency id` distintos da mesma linhagem, e
boa parte dos lançamentos soviéticos tem entidade militar como operador. Um leaderboard all-time
por operador fatia ~2.500 lançamentos de uma linhagem em três ou mais linhas e entrega o primeiro
lugar para quem não é o primeiro.

**Recusado: mapa de aliases de linhagem curado à mão.** Seria o padrão de
`catalog/npm/technologies.yaml` do `dependency-intelligence` — mas ali a taxonomia **é** o
produto. Aqui seria passivo permanente de manutenção, re-verificável a cada agência nova da LL2,
e não verificável por quem avalia o portfólio.

**Proibido: leaderboard all-time por operador.** Não é adiado — é proibido. A análise histórica
troca a **dimensão de agrupamento**:

| Recorte | Dimensão | Rótulo obrigatório |
|---|---|---|
| Ranking atual | `provider.id`, janela de 10 anos | `Últimos 10 anos` |
| Histórico — geografia | `location.countryCode` | **`por país do sítio de lançamento`** |
| Histórico — linhagem | `rocketConfig.families[]` | `por família de foguete` |
| Ficha de um operador | contagem all-time daquele id + anos de atividade | nome próprio da agência |

**`families[]` resolve o problema soviético de graça** — a linhagem que o `agency id` fatia, a
família de foguete preserva. "Soyuz: N lançamentos" está correto independentemente de quem operou.

**País do sítio, não país do operador.** `provider.countryCodes` é array (Arianespace/ESA é
multinacional) e exigiria regra de atribuição: primeiro elemento, dupla contagem, ou bloco
curado — as três são erro ou curadoria. Baikonur → Cazaquistão é **verdade**, e o rótulo é o que
impede a verdade de enganar. É também a dimensão correta para o mapa.

**A janela não mata a amostra:** SpaceX ~380 de ~410 dentro; Rocket Lab 100% (primeiro voo 2017);
ULA, Arianespace, Roscosmos, CASC com dezenas a centenas. A janela até *melhora* o estimador,
tornando os `n` comparáveis entre operadores.

---

## BR-08 — Precisão de NET → tratamento de exibição

**Status:** definitivo · **Origem:** LL2 + derivado

`net_precision` é um **objeto**; o tier sai de `net_precision.abbrev` por **whitelist**.

| Tier | `abbrev` | Tratamento | Exemplo | %futuros |
|---|---|---|---|---:|
| `exact` | `SEC`, `MIN` | contador tickando **com segundos** | `T− 04:21:32` | 12 |
| `hour` | `HR` | contador tickando, resolução de **minuto** | `T− 2d 04h 21m` | 2 |
| `day` | `DAY` | **sem tick**, data sem hora | `em 5 dias · 21 ago 2026` | 2 |
| `month` | `M`, `MONTH` | mês e ano | `Agosto 2026` | 25 |
| `period` | `Q1`–`Q4`, `H1`, `H2` | período | `Q4 2026` · `H2 2026` | 22 |
| `year` | `Y`, `FY` | ano + marca de indefinição | `2026 (TBD)` | 37 |
| `unknown` | qualquer outro, ou `null` | sem data | `Data a definir` | — |

**Ticam apenas `exact` e `hour` — 14 de 100 futuros.** Um `T−04:21:32` universal seria precisão
fabricada em 86% dos casos.

Três armadilhas, em ordem de gravidade:

1. **`M` é *Month*. `MIN` é *Minute*.** Confundir os dois transforma um lançamento a um ano de
   distância em contador tickando. É a armadilha número um deste arquivo e tem teste com nome
   próprio.
2. **Whitelist, com fallback para o tier mais grosseiro.** `abbrev` desconhecido cai em `unknown`,
   **nunca** em `exact`. A LL2 pode adicionar valores; a falha tem que ser conservadora.
3. **Janela vs ponto.** Tier ≤ `hour` e `window_end − window_start > LAUNCH_WINDOW_SPREAD_MIN`
   (60 min) → exibir a janela ao lado do contador (`janela 14:20–16:50 UTC`). Contador ao segundo
   sobre janela de duas horas é preciso sobre a coisa errada.

O campo derivado `countdownMode` (`exact` | `hour` | `day` | `window`) é **calculado no servidor**.
Se cada componente derivasse por conta, um lançamento de precisão anual acabaria tickando
segundos num canto da tela e mostrando intervalo em outro. Uma implementação só.

**Consumidores:**
- O contador tica **no cliente**, a partir do `net` armazenado. O bloco declara a data UTC do
  registro na fonte (`llLastUpdated`), distinta da sincronização local. A janela próxima é
  consultada a cada 15 minutos; o relógio não insinua precisão nem consulta externa a cada tick.
- `net` passa com a página aberta → o contador para em `T− 00:00:00` e troca para `Janela aberta`.
  **Nunca conta negativo.**
- A timeline "This Week in Space" inclui, no lado futuro, **somente tier ≤ `day`**. Um lançamento
  de precisão anual não pertence a uma janela de 7 dias. Lado passado: todo `ATTEMPTED`.

---

## BR-09 — Lançamento herói e cadeia de fallback

**Status:** definitivo · **Origem:** derivado

```
HERO_STATUS_ALLOWED = {go, tbc}
HERO_MAX_TIER       = day
```

`min(net)` entre futuros escolhe um `year`/`tbd`: sem data, sem confirmação, com contador falso de
meses. Viabilidade medida em 100 futuros: `go=10` + `tbc=3` = 13 candidatos por status;
`tier ≤ day` = 16. A interseção quase nunca é vazia — mas "quase" exige a cadeia.

| # | Condição | O herói mostra |
|---|---|---|
| **0** | existe `status = in_flight` | **`EM VOO AGORA`** — sem contador. Voo em andamento é o melhor herói possível |
| **1** | `status ∈ {go, tbc}` **e** `tier ≤ day`, menor `net` | contador conforme `BR-08` |
| **2** | `status ∈ {go, tbc}` **e** `tier ≤ month`, menor `net` | `Agosto 2026` + badge de status, **sem contador** |
| **3** | qualquer `UPCOMING`, menor `net` | rótulo grosseiro do tier + `Data não confirmada` |
| **4** | nada `UPCOMING` (sync falhou, dado velho) | **último `CONCLUDED`**, rotulado `Último lançamento` com o resultado, e `isFallbackToPast = true` |

Nunca herói vazio. Nunca contador fabricado. O degrau 4 é o que faz a home sobreviver a um sync
falho, e o flag no payload é o que permite a UI trocar o rótulo em vez de mentir.

O ponteiro do herói é recomputado a cada sync — é uma query, não um job.

---

## BR-10 — Contadores da LL2 nunca fundidos com derivados

**Status:** definitivo · **Origem:** LL2

`provider.llTotalLaunchCount`, `llSuccessfulLaunches`, `llConsecutiveSuccesses`,
`rocketConfig.llTotalLaunchCount` e `launch.agencyAttemptCount` são agregados **da LL2**, sobre a
população **dela** — all-time, sem os predicados de `BR-01`, sem a janela de `BR-07`.

**Proibido:** usá-los como insumo de `BR-03` a `BR-06`, ou somá-los com nossos números.

**Permitido, e recomendado:**
- Exibir crus, visualmente separados, rotulados como número da LL2, com o escopo all-time
  explícito. `consecutive_successful_launches` em particular — *"412 lançamentos consecutivos sem
  falha"* é manchete de confiabilidade melhor que qualquer porcentagem, é métrica real da
  indústria, e custa zero cálculo.
- **Como oráculo de validação.** Nossa contagem por operador comparada com
  `agency_launch_attempt_count`: divergência é bug no pipeline. É a verificação mais forte do
  projeto e custa uma query.
- `"This was SpaceX's 412th launch attempt"` na página da missão.

**Por que é regra e não detalhe:** eles são convenientes exatamente onde são errados — economizam
um `GROUP BY` e devolvem um número que não bate com o nosso. Duas fontes para a mesma pergunta na
mesma tela, divergindo por alguns pontos, invalida a credibilidade de todo o resto.

---

## BR-11 — Ausência de dado nunca renderiza como valor

**Status:** definitivo · **Origem:** derivado

| Campo | Condição | Comportamento |
|---|---|---|
| `reliability` | `n < 10` ou fora da janela | `Not enough flights` / `Histórico insuficiente`. Nunca `0`, nunca `—` |
| `momentum` | `base < 6` ou `base = 0` | Linha **oculta**. Nunca `0%`, nunca "estável" |
| `momentum` | `= 0.0` | **É valor.** Exibe `0%`. `0.0 ≠ null` |
| `cadence` | `attempted365 = 0` | Oculta; exibe o estado de `BR-06`. Nunca `0,0/mês` |
| `netPrecision` | `null` ou desconhecido | Tier `unknown` → `Data a definir` |
| `mission.orbit` | `null` | Fatia **`Unknown` explícita** no gráfico. **Não descartar** — descartar encolhe o denominador e infla todos os percentuais |
| `pad.latitude/longitude` | `null` ou `(0,0)` | Pad **fora do mapa**, contado em `omittedWithoutCoordinates`. `(0,0)` é ausência, não Golfo da Guiné |
| `image` | `null` | Placeholder do design system, nunca imagem quebrada |
| `imageCredit` | `null` | Omitir a linha de crédito; **nunca** renderizar "by null" |
| `leo_capacity`, `launch_cost` | `null` (maioria) | Campo **escondido**. Nunca `0 kg`, nunca `$0` (`BR-15`) |
| `failReason` | `null`, ou status não é falha | Seção ausente |

**Invariante:** um `0` é uma afirmação; um vazio é a verdade.

---

## BR-12 — Período parcial nunca comparado como cheio

**Status:** definitivo, incluindo a guarda · **Origem:** derivado

O ano corrente é parcial. Uma barra de 2026 ao lado de 2025 sugere colapso do setor em janeiro.

```
elapsed = (dia do ano de hoje) / (dias do ano)

projeção = round(contagemYTD / elapsed)
  exibida SOMENTE se elapsed >= PARTIAL_YEAR_MIN_ELAPSED (0,25)
  SEMPRE tracejada, SEMPRE rotulada "projetado"
  NUNCA somada, exportada, nem usada por outra regra
```

Sem a guarda: 15 de janeiro com 8 lançamentos projeta `8 / 0,041 = 195`. Com `elapsed < 0,25` a
projeção é `null` e a barra do ano corrente é apenas marcada como parcial.

**E o bloco Launch Statistics da home usa `últimos 12 meses`, não "ano corrente".** Em janeiro,
"ano corrente" tem ~15 lançamentos e provavelmente zero falhas — o bloco anunciaria **100% de
sucesso** na primeira tela, uma afirmação de amostra pequena no lugar mais visível do produto.
Trailing-365 é imune por construção e é uma afirmação melhor o ano inteiro. O gráfico de barras
continua em anos-calendário, com esta regra aplicada ao ano corrente.

### Calibração contra o corpus real (2026-08-27)

2026, `elapsed = 239/365 ≈ 0,65`: `total = 356`, projeção = **544**. Contra 2025 fechado em 341
e 2024 em 273, a extrapolação está na tendência de crescimento observada nos anos anteriores, não
destoante. `PARTIAL_YEAR_MIN_ELAPSED = 0,25` segue definitivo: nenhuma evidência de que o piso
esteja alto ou baixo demais — o teste unitário já cobre a borda exata (0,25 projeta, 0,2499 não).

---

## BR-13 — Declaração de amostra, frescor e orçamento

**Status:** definitivo · **Origem:** derivado

O corpus é o **dataset LL2 inteiro** — ~7.964 lançamentos, de Sputnik 1 (1957-10-04) aos 362
futuros. Não é amostra, e isso é uma vantagem que precisa estar dita: ao contrário dos projetos
irmãos, aqui não há viés de amostragem. O que há é **viés de escopo** (`BR-07`) e **frescor
limitado** (15 requests/hora).

Todo endpoint agregado devolve:

```ts
meta: {
  generatedAt: string;
  lastSyncedAt: string | null;
  staleness: 'fresh' | 'stale' | 'critical';
  contractHealth: 'ok' | 'degraded';
  dataSource: 'live' | 'dev_mirror' | 'fixtures';
  windowLabel: string;                  // "últimos 10 anos" | "1957–2026"
  reliabilityC: number;                 // o prior desta run
  reliabilityM: number;
  coverage: { launchCount: number; expectedCount: number | null;
              fromNet: string | null; toNet: string | null; isComplete: boolean };
  dataHealth: { orphanCount: number; missingPadCoords: number; missingOrbit: number };
}
```

E a UI exibe, **visível, não em tooltip**:

> 7.964 lançamentos, 1957–2026. Rankings de empresa cobrem os últimos 10 anos.
> Sincronizado em 08 out. 2026, 10:15 UTC.

Por decisão do produto em 2026-10-08, frescor operacional permanece em `/meta/sync`; a interface
de consulta não exibe banners de dado atrasado. A data exata é visível e só muda após um upsert
real bem-sucedido. Dados de mirror e fixtures continuam identificados explicitamente.

**Limiares de frescor:** `fresh` < 2 h · `stale` 2–24 h · `critical` > 24 h desde o último upsert
bem-sucedido.

`dataSource` existe para que dado do mirror ou de fixture **nunca** seja exibido como se fosse
live.

### Ordem de derivação, obrigatória

```
1. classificar todo lançamento               BR-01, BR-02  → coluna persistida
2. C por query direta, na janela de BR-07     BR-03
3. agregados por operador: s, n, attempted    BR-01, BR-02
4. reliability            ← depende de 2 E 3  BR-03, BR-04
5. momentum, cadence, estado de atividade     BR-05, BR-06
6. ponteiro do herói                          BR-09
```

`C` no passo 2 é **query direta**, nunca leitura de `provider_stats`.

---

## BR-14 — Atribuição da LL2 e licença de imagem

**Status:** definitivo, **obrigação de licença** · **Origem:** LL2

- Texto `Data provided by The Space Devs — Launch Library 2` com link ativo para
  `https://thespacedevs.com/llapi`, em **toda** página que exibe dado da LL2.
- Link real e navegável — não `<span>`, não `pointer-events: none`.
- Sempre que uma imagem é exibida, exibir também `imageCredit` e o nome/link de
  `imageLicenseName`/`imageLicenseUrl`. Crédito de imagem é obrigação da licença **da imagem**,
  separada da atribuição da API. `credit` nulo → omitir a linha (`BR-11`), nunca "by null".
- `imageSingleUse = true` → **não** usar em card de listagem nem em thumbnail reaproveitado; só
  no contexto único.
- Imagem é **hotlink** ou URL armazenada. Nunca re-hospedada, nunca passada por otimizador que
  copie bytes para a nossa origem.

Não é preferência de design. Remover viola os termos.

---

## BR-15 — Massa e custo são slots proibidos

**Status:** definitivo · **Origem:** LL2

**Não existe massa de payload em lugar nenhum da LL2.** `rocket.payloads` é array vazio.
`leo_capacity` e `launch_cost` são nulos na maioria.

**Proibido criar coluna, campo de API, filtro ou espaço na UI para:**

| Slot | Por quê |
|---|---|
| massa de payload (kg) | o campo não existe |
| toneladas em órbita por ano | não existe massa para somar |
| custo por kg | faltam **as duas** metades da razão |
| custo de lançamento como número principal | nulo na maioria → `BR-11` esconderia quase sempre |
| market share por massa | não existe massa. Share por **contagem** é permitido |
| score de "dificuldade" de órbita | exigiria delta-v ou massa; seriam pesos inventados |

`leo_capacity` e `launch_cost`, **quando presentes**, podem aparecer como fato cru na página do
foguete, escondidos quando nulos — nunca como base de métrica derivada e nunca em ranking (a
ordenação seria sobre o subconjunto que tem dado, não sobre o setor).

**Por que é regra e não observação:** o slot é matado **antes** de aparecer no mock.

---

## Constantes do sistema

Um único lugar no código — `apps/api/src/intelligence/constants.ts` — espelhado aqui.

```ts
// --- crédito de resultado ------------------------------------------- BR-02
PARTIAL_FAILURE_CREDIT          = 0.5

// --- reliability ---------------------------------------------------- BR-03
RELIABILITY_PRIOR_WEIGHT        = 10          // m — calibrado contra o corpus real, 2026-08-27
RELIABILITY_MIN_CONCLUDED       = 10          // piso; = m de propósito — idem

// --- momentum ------------------------------------------------------- BR-05
MOMENTUM_WINDOW_DAYS            = 365
MOMENTUM_MIN_BASE               = 6           // calibrado contra o corpus real, 2026-08-27
MOMENTUM_BAR_CLAMP_PCT          = 100         // só layout

// --- cadence e atividade -------------------------------------------- BR-06
CADENCE_WINDOW_DAYS             = 365
CADENCE_MONTHS                  = 12
CADENCE_ABSOLUTE_DISPLAY_BELOW  = 1.0         // < 1/mês → contagem absoluta
ACTIVE_MAX_DAYS_SINCE_LAST      = 365
DORMANT_MAX_DAYS_SINCE_LAST     = 1825        // 5 anos

// --- escopo de operador --------------------------------------------- BR-07
PROVIDER_RANKING_WINDOW_YEARS   = 10

// --- tiers de net_precision ----------------------------------------- BR-08
NET_TIER_EXACT                  = ['SEC', 'MIN']    // ATENÇÃO: MIN = minuto
NET_TIER_HOUR                   = ['HR']
NET_TIER_DAY                    = ['DAY']
NET_TIER_MONTH                  = ['M', 'MONTH']    // ATENÇÃO: M = mês
NET_TIER_PERIOD                 = ['Q1','Q2','Q3','Q4','H1','H2']
NET_TIER_YEAR                   = ['Y', 'FY']
                                  // qualquer outro → unknown
COUNTDOWN_TICKING_TIERS         = ['exact', 'hour']
COUNTDOWN_SECONDS_TIERS         = ['exact']
LAUNCH_WINDOW_SPREAD_MIN        = 60          // minutos

// --- herói ---------------------------------------------------------- BR-09
HERO_STATUS_ALLOWED             = ['go', 'tbc']
HERO_MAX_TIER                   = 'day'

// --- timeline ------------------------------------------------------- BR-08
THIS_WEEK_LOOKBACK_DAYS         = 3           // rolante, nunca date_trunc('week')
THIS_WEEK_LOOKAHEAD_DAYS        = 7

// --- período parcial ------------------------------------------------ BR-12
PARTIAL_YEAR_MIN_ELAPSED        = 0.25        // calibrado contra o corpus real, 2026-08-27

// --- frescor -------------------------------------------------------- BR-13
STALENESS_FRESH_MAX_HOURS       = 2
STALENESS_STALE_MAX_HOURS       = 24
```

O orçamento da LL2 (`LL2_HOURLY_LIMIT`, `LL2_HOURLY_RESERVE`, `LL2_PAGE_LIMIT`) vive em env e
está documentado em [`05-pipeline-de-dados.md`](05-pipeline-de-dados.md).

---

## Testes obrigatórios

Funções puras, isoladas de controller e Prisma, com números fixos. O instante entra como
parâmetro.

**`classify.ts` — BR-01, BR-02**
- `success` + `net` passado → `ATTEMPTED` **e** `CONCLUDED`, crédito `1.0`
- `partial_failure` + passado → `ATTEMPTED` **e** `CONCLUDED`, crédito **`0.5`**
- `in_flight` + passado → `ATTEMPTED`, **não** `CONCLUDED`
- `tbd` + futuro → `UPCOMING` apenas
- **`success` + `net` futuro** (vazamento medido) → `ORPHAN`, fora de tudo
- **`go` + `net` passado** (linha nunca resolvida) → `ORPHAN`, e `isAwaitingResult = true`
- `net = null` → fora de todos os conjuntos
- operador `null` → fora das stats por operador, dentro dos globais
- 3 sucessos + 1 parcial + 1 falha → `s = 3.5`, `n = 5`; e os percentuais **por contagem** somam
  exatamente `100`

**`reliability.ts` — BR-03, BR-04**
- `n = 0` → `null` (não `0`, não `C`)
- `n = 9` → `null` (piso)
- `n = m = 10`, `s = 10`, `C = 0.96` → **`98.0`**; e assertar `n = m ⇒ score = (p̂ + C)/2`
- `s = 400, n = 410` → **`97.5`**
- `s = 60, n = 65` → **`92.8`** (sobe: o cru `92.3` está abaixo de `C`)
- `s = 158, n = 160` → **`98.6`**
- `s = 1500, n = 1600` → **`93.8`**, e invariante a `C ∈ [0.90, 0.99]`
- monotonicidade: `+1 sucesso` nunca reduz o score; `+1 falha` nunca aumenta
- `n = 10_000` → `|score − cru| < 0.1` pp
- teste de contrato: `successRateRaw` não é chave de ordenação em nenhum repositório

**`momentum.ts` — BR-05**
- `base = 5` → `null` (piso)
- **`base = 6, atual = 6` → `0.0` e `!== null`** (valor vs ausência)
- `base = 113, atual = 140` → `+0.2389…` → exibe `+24`
- `base = 8, atual = 0` → **`-1.0`**, **não** `null`
- `base = 0, atual = 10` → `null` (nunca `Infinity`)
- a exibição nunca produz decimal no percentual

**`cadence.ts` / `activity-state.ts` — BR-06**
- `attempted365 = 0` → `null` (nunca `0.0`)
- `attempted365 = 45` → `3.75` → exibe `3,8/mês`
- `attempted365 = 5` → `0.4166…` → exibe **`5 lançamentos em 12 meses`**
- bordas exatas: `d = 365` → `active`; `366` → `dormant`; `1825` → `dormant`; `1826` → `historical`
- `historical` → `peakYear` é o `max` por ano-calendário, com o ano

**`countdown-mode.ts` — BR-08**
- `'MIN'` → tickando **com** segundos
- **`'M'` → tier `month`, sem contador** — a armadilha `M` vs `MIN`, teste com nome próprio
- `'HR'` → tickando **sem** segundos
- `'Y'` → `2026 (TBD)`; `'Q4'` → `Q4 2026`
- `'XYZ'` desconhecido → `unknown`, **nunca** tickando
- `netPrecision = null` → `Data a definir`
- tier `exact` com janela de 150 min → exibe a janela junto
- `net` no passado por 1 s → contador em `00:00:00`, nunca negativo

**`hero.ts` — BR-09**
- fixture com `year`/`tbd` a 3 meses **+** `go`/`MIN` a 5 dias → escolhe o `go`/`MIN`
- fixture com um `in_flight` → **`in_flight` vence tudo**
- fixture sem nenhum `go`/`tbc` de tier ≤ `day` → degrau 2, sem contador
- fixture sem nenhum `UPCOMING` → último `CONCLUDED`, `isFallbackToPast = true`

**`partial-period.ts` — BR-12**
- 15 de janeiro, 8 lançamentos → `elapsed = 0.041 < 0.25` → projeção **`null`** (não `195`)
- 1 de julho, 120 lançamentos → `elapsed ≈ 0.5` → projeção `240`, marcada `projected`

**`staleness.ts` — BR-13**
- último upsert há 1 h → `fresh`; 3 h → `stale`; 30 h → `critical`; `null` → `critical`

Cobertura ampla de e2e **não é objetivo**. O valor está em travar estas regras contra regressão.

---

## Rejeitado — e por quê

| Métrica | Motivo |
|---|---|
| Custo por kg em órbita | Faltam **as duas** metades da razão |
| Toneladas em órbita / tendência de massa | `rocket.payloads` é vazio; não há campo de massa |
| Previsão de data de lançamento | Sem histórico de remarcação. Adivinhar data é o oposto da tese do produto |
| Detecção de anomalia | ~250 lançamentos e ~10 falhas por ano no mundo. Não há população para "anômalo" significar algo |
| Probabilidade de scrub por clima | Sem dado meteorológico. Seria invenção com casas decimais |
| Análise de sentimento / notícias | Sem fonte, e adjacente a IA — fora por decisão do dono |
| ELO / head-to-head de foguetes | Foguetes não competem em pares. ELO sem confronto é aritmética sobre nada |
| Tendência de confiabilidade por ano | 0–2 falhas por ano por operador. Ruído com aparência de insight |
| Decaimento temporal no Reliability | Melhor em teoria; destrói a reprodutibilidade no papel, e `BR-07` já resolve por corte limpo. Uma solução, não duas |
| Score de dificuldade de órbita | Exigiria delta-v ou massa. Pesos inventados vestidos de física |
| "Space Power Index" por país | Pesos arbitrários, invalidável, e destrói a decomposição que torna as outras métricas defensáveis |
| Mapa de aliases de agência | Passivo permanente de curadoria. `BR-07` resolve por escopo |
| Market share por massa | Sem massa. Por contagem é permitido |
| Turnaround de pad | Computável, mas é uma quinta métrica. Roadmap |
| Taxa de pouso de booster | O dado existe (`llSuccessfulLandings`) e a métrica é boa. **Roadmap**, não MVP |

### Uma exceção, com condição de ativação escrita

**Estatística de slip observada** — *"atraso mediano deste operador: 11 dias"*. É a única
inteligência genuinamente nova possível aqui, e custa **zero requests extra**: o passe horário de
futuros já traz o `net`, basta gravar um snapshot no mesmo passo.

Fora do MVP. Quando entrar, é **estatística histórica observada, nunca previsão** — "atrasou 11
dias na mediana", e nunca "vai atrasar 11 dias".

---

## Índice

| ID | Regra | Status |
|---|---|---|
| BR-01 | Classificação e elegibilidade | definitivo |
| BR-02 | Crédito de resultado e composição dos percentuais | definitivo |
| BR-03 | Reliability Score (bayesiano + piso) | definitivo — `m`/piso calibrados 2026-08-27 |
| BR-04 | Success Rate cru é evidência, nunca ranking | definitivo |
| BR-05 | Launch Momentum (T365 vs P365) | definitivo — piso calibrado 2026-08-27 |
| BR-06 | Launch Cadence e estado de atividade | definitivo — limiares calibrados 2026-08-27 |
| BR-07 | Identidade de operador: janela de 10 anos | definitivo |
| BR-08 | Precisão de NET → exibição | definitivo |
| BR-09 | Lançamento herói e cadeia de fallback | definitivo |
| BR-10 | Contadores da LL2 nunca fundidos | definitivo |
| BR-11 | Ausência de dado nunca renderiza como valor | definitivo |
| BR-12 | Período parcial nunca comparado como cheio | definitivo — guarda calibrada 2026-08-27 |
| BR-13 | Declaração de amostra, frescor e orçamento | definitivo |
| BR-14 | Atribuição da LL2 e licença de imagem | definitivo (licença) |
| BR-15 | Massa e custo são slots proibidos | definitivo |
