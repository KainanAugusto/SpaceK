# ADR 0006 — `net_precision` como cidadão de primeira classe

**Status:** aceito · 2026-08-18

## Contexto

O esboço original tinha o contador `T − 04 : 21 : 32` como o elemento principal da home.

Medição em 100 lançamentos futuros da LL2:

```
Y   (ano)        37
M   (mês)        25
Q3/Q4 (trim.)    19
MIN (minuto)     11
H2  (semestre)    3
HR  (hora)        2
DAY (dia)         2
SEC (segundo)     1
```

**Apenas 14 de 100 têm `net` preciso até a hora ou melhor.** 37 têm precisão de *ano*. E 86 de 100
estão com status `TBD`.

Um contador de segundos para um lançamento cuja data conhecida é "2026" não é um bug de formatação —
é o produto afirmando uma precisão que o dado não tem, na primeira tela.

## Decisão

`net_precision` governa a apresentação de **toda** data futura, através de sete tiers (`BR-08`).
Contador tickando existe apenas para `exact` (`SEC`, `MIN`) e `hour` (`HR`) — 14% dos casos.

Três decisões de implementação que fazem parte desta:

1. **`countdownMode` é calculado no servidor** e vem no payload. O frontend **nunca** deriva o modo
   a partir de `netPrecision`. Se derivasse, um lançamento de precisão anual acabaria tickando
   segundos num componente e mostrando intervalo em outro.
2. **Whitelist com fallback para o tier mais grosseiro.** `abbrev` desconhecido cai em `unknown`,
   nunca em `exact`. A LL2 pode adicionar valores; a falha tem que ser conservadora.
3. **O herói tem predicado de seleção** (`BR-09`), porque `min(net)` entre os futuros escolheria um
   `year`/`tbd` — o pior herói possível.

## Consequências

**Positivas**

- **É o diferencial do produto.** Todo concorrente finge saber a hora exata; este mostra a
  confiança do dado. A incerteza deixa de ser um problema a esconder e passa a ser a informação.
- Coerente com o invariante do portfólio: dado ausente ou imprecise nunca é apresentado como
  preciso.
- O componente de contador vira a assinatura visual da interface, com conteúdo real por trás.

**Negativas**

- A home é menos "dramática" que a de um site de countdown puro — na maioria das visitas o herói não
  está tickando segundos.
- Sete tiers é mais código que um `formatDistance`, e exige uma cadeia de fallback de cinco degraus
  para o herói.
- Exige disciplina permanente: `M` (mês) vs `MIN` (minuto) é uma armadilha real, e tem teste com
  nome próprio por isso.

## Alternativas recusadas

**Contador universal, com um asterisco quando a data é imprecisa.** O asterisco não conserta o
número grande e tickando no centro da tela. Quem olha, lê o contador.

**Mostrar só lançamentos com data precisa.** Descartaria 86% dos futuros e tornaria a página
"próximos lançamentos" quase vazia — além de esconder informação verdadeira (que existe um
lançamento planejado para 2026) por não ser precisa.

**Derivar a precisão do formato do `net`.** Um `net` com hora cheia (`12:00:00`) não significa
precisão de segundo. A precisão é o que a LL2 **declarou**, não o que o formato sugere.

## Gatilho de revisão

Nenhum. Esta é a tese do produto.
