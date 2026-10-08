# ADR 0007 — Identidade de operador resolvida por janela de 10 anos

**Status:** aceito · 2026-08-18

## Contexto

O esboço tinha um ranking `LAUNCH PROVIDERS` por contagem total de lançamentos.

Isso é **quantitativamente errado** no histórico completo. `Roscosmos`, `Soviet Space Program` e
`RVSN USSR` são `agency id` distintos da LL2 cobrindo a mesma linhagem, e boa parte dos lançamentos
soviéticos tem uma entidade militar como `launch_service_provider`. Um leaderboard all-time fatia
~2.500 lançamentos de uma linhagem em três ou mais linhas e entrega o primeiro lugar para quem não
é o primeiro.

Além disso, confiabilidade de 1965 não é comparável a confiabilidade de 2026 — eras diferentes, e
critérios de reporte de sucesso diferentes.

## Decisão

**Todo ranking de operador usa uma janela de 10 anos.** `PROVIDER_RANKING_WINDOW_YEARS = 10`,
aplicado a `BR-03`, `BR-04`, `BR-05`, `BR-06` e à contagem.

**Leaderboard all-time por operador é proibido** — não adiado. A API responde `400`
`CONFLICTING_FILTERS` para `sort=reliability` com `window=all`.

A análise histórica troca a **dimensão de agrupamento**:

| Recorte | Dimensão |
|---|---|
| Histórico — geografia | `location.countryCode`, rotulado **"por país do sítio de lançamento"** |
| Histórico — linhagem | `rocketConfig.families[]`, rotulado "por família de foguete" |
| Ficha de um operador | contagem all-time daquele id, com os anos de atividade |

## Consequências

**Positivas**

- **Custo de curadoria zero e manutenção zero.**
- Resolve um segundo problema de graça: remove a comparação inválida entre eras por corte limpo — o
  que também dispensa decaimento temporal no Reliability (`BR-03`).
- **A janela até melhora o estimador**, tornando os `n` comparáveis entre operadores.
- `families[]` **resolve o problema soviético sem curadoria**: a linhagem que o `agency id` fatia,
  a família de foguete preserva. "Soyuz: N lançamentos" está correto independentemente de quem
  operou.
- A pergunta do produto já é sobre a era atual — "quem está lançando agora, e com que
  confiabilidade" é intrinsecamente uma pergunta de janela. Escopar não contorna o problema:
  declara o escopo certo.

**Negativas**

- **Perde-se o leaderboard all-time**, que é uma coisa que as pessoas querem ver.
- Operador defunto não tem Reliability. Tem registro histórico cru (`BR-04`) e os anos de atividade.
- A janela é um número arbitrário. Marcado `definitivo` porque 10 anos cobre a era comercial atual
  inteira, mas é uma escolha, não uma dedução.

## Alternativas recusadas

**Mapa de aliases de linhagem curado à mão.** Seria o padrão de `catalog/npm/technologies.yaml` do
`dependency-intelligence` — mas ali a taxonomia **é** o produto. Aqui seria passivo permanente de
manutenção, re-verificável a cada agência nova da LL2, e não verificável por quem avalia o
portfólio.

**Usar `agency.parent` para consolidar.** Ajuda em alguns casos (Arianespace → ArianeGroup) e não
resolve o caso que importa: Roscosmos e Soviet Space Program não são pai e filho, são entidades
historicamente distintas. Resolveria uma fração do problema e daria a impressão de ter resolvido
tudo.

**Ranking all-time com nota de rodapé sobre linhagem.** A nota não conserta a ordem da lista. Quem
olha, lê a lista.

**Agrupar por `provider.countryCodes`.** É array (Arianespace/ESA é multinacional) e exigiria regra
de atribuição: primeiro elemento, dupla contagem, ou bloco curado — as três são erro ou curadoria.
País do **sítio** é uma pergunta diferente, respondida com exatidão, e é a dimensão correta para o
mapa de qualquer forma.

## Gatilho de revisão

Se a LL2 publicar um campo de linhagem de agência confiável e populado.
