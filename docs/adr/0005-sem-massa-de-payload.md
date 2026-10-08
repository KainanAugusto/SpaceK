# ADR 0005 — Sem massa de payload e sem custo

**Status:** aceito · 2026-08-18

## Contexto

O esboço original do produto tinha uma seção `PAYLOAD` na página de missão:

```
PAYLOAD
Starlink satellites
Mass       ~17,000 kg
Type       Communications
```

Verificação na LL2 2.3.0: **não existe campo de massa de payload em lugar nenhum do grafo de
resposta.** `rocket.payloads` volta array vazio. `rocket.configuration.launch_mass` e
`leo_capacity` existem mas vêm `null` na maioria dos registros. `launch_cost` também.

O que existe: `mission.type` (`Communications`, `Government/Top Secret`), `mission.description`,
`mission.orbit`.

## Decisão

**A seção `PAYLOAD` não existe.** No lugar dela, a página de missão mostra **MISSION** (tipo,
descrição, órbita, programa) e **ROCKET** (família, reusável, voo inaugural, contadores da LL2).

E mais forte que isso: massa e custo são **slots proibidos** (`BR-15`). Não se cria coluna, campo de
API, filtro nem espaço na UI para eles.

## Consequências

**Positivas**

- Nada no produto depende de um campo que não existe.
- Mata de antemão uma família inteira de métricas indefensáveis: custo por kg, toneladas em órbita
  por ano, market share por massa, score de dificuldade de órbita.
- A página de missão fica com conteúdo que é sempre presente, em vez de uma seção que estaria vazia
  na maioria dos lançamentos.

**Negativas**

- Perde-se um número que o esboço queria, e que é genuinamente interessante.
- "Toneladas em órbita por ano" é uma métrica boa da indústria e fica fora do alcance do produto.

## Alternativas recusadas

**Segunda fonte para massa** (Gunter's Space Page, JSR). ADR 0001 detalha: scraping frágil,
normalização entre fontes, manutenção permanente — para um número decorativo.

**Exibir `launch_cost` e `leo_capacity` como métrica.** São nulos na maioria. Um ranking por eles
ordenaria o subconjunto que tem dado, não o setor — e `BR-11` esconderia o campo quase sempre, o
que denuncia que a métrica não deveria existir. Permitido apenas como **fato cru** na página do
foguete, escondido quando nulo.

**Estimar massa a partir da órbita e do foguete.** Seria inventar dado com casas decimais. É
exatamente o oposto da tese do produto.

## Gatilho de revisão

Se a LL2 adicionar massa de payload de forma populada e confiável. Nesse caso, o slot volta em
discussão — mas como campo `null`-aware desde o primeiro dia, sujeito a `BR-11`.
