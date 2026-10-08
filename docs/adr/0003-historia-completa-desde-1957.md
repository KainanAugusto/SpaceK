# ADR 0003 — Armazenar a história completa desde 1957

**Status:** aceito · 2026-08-18

## Contexto

O esboço original estimava "20 anos × ~2.000 lançamentos/ano = 40.000 lançamentos" e considerava
guardar apenas uma janela recente para manter o projeto pequeno.

A medição desmontou a premissa: a LL2 tem **7.964 lançamentos cobrindo 1957 até hoje** — a
estimativa estava ~10× alta. A média histórica é ~110 lançamentos/ano; mesmo os anos recordes
recentes ficam em ~250.

Com `mode=normal` e `limit=100`, a história inteira são **80 requests**.

## Decisão

Armazenar **todo o dataset**, de Sputnik 1 (1957-10-04) aos lançamentos programados. Sem janela de
retenção, sem expurgo.

## Consequências

**Positivas**

- "Lançamentos por ano, 1957–2026" é um gráfico que quase nenhum concorrente tem, e custa o mesmo
  que "últimos 5 anos".
- O banco inteiro fica **abaixo de 10 mil linhas** — o que habilita a decisão de não ter
  materialized view (ADR 0010) e de normalizar sem custo (`02`).
- A história é **imutável**: só o futuro e o passado recente mudam. É o que torna o regime
  permanente de sync tão barato (~4 req/h) comparado ao seed.
- Nenhuma decisão futura fica bloqueada por dado que não foi guardado.

**Negativas**

- O seed inicial custa ~93 requests ≈ **6,2 h de relógio** a 15 req/h. É um custo único, e exige
  que o backfill seja retomável e idempotente — o que é bom de qualquer forma.
- Dado antigo é de qualidade desigual: `mission.orbit` nulo em fração relevante do histórico,
  identidade de operador suja na era soviética. Tratado por `BR-11` (fatia `Unknown` explícita) e
  ADR 0007 (janela de ranking), **não** por descartar as linhas.

## Alternativas recusadas

**Janela de 5 ou 10 anos no armazenamento.** Economizaria ~55 requests **uma vez**, e em troca
mataria a análise histórica, que é metade da tese do produto. O cálculo não fecha.

**Guardar a história em granularidade agregada** (contagens por ano, sem as linhas). Impediria
qualquer filtro composto na Analytics, e o ganho de espaço é irrelevante em 8 mil linhas.

## Gatilho de revisão

Nenhum previsível. O corpus cresce ~250 linhas/ano — em uma década continua trivial.
