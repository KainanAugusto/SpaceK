# ADR 0009 — Reliability por média bayesiana, não Wilson nem Laplace

**Status:** aceito · 2026-08-18

## Contexto

O esboço tinha um `RELIABILITY` por operador e, separadamente, um `SUCCESS RATE`. Na própria
maquete a SpaceX aparecia como **96.9** nas duas listas — porque são o mesmo insumo. Duas das
quatro "métricas de inteligência" eram uma só.

E a taxa crua é armadilha de amostra pequena: um operador com **3 de 3** mostra 100% e passa na
frente da SpaceX. Sem correção, o ranking de confiabilidade é dominado por quem quase não lançou.

## Decisão

**Duas mudanças acopladas:**

1. O Success Rate cru é **rebaixado de métrica a evidência** (`BR-04`): exibido sempre junto do
   score, com o `n` (`400/410 · 97,6%`), e **proibido** como coluna de ordenação.
2. O Reliability passa a ser uma **média bayesiana ponderada encolhendo para a taxa do setor**,
   mais um **piso de visibilidade** (`BR-03`):

```
Reliability = ( n/(n+m) · (s/n)  +  m/(n+m) · C ) × 100     m = 10
n < 10 → null
```

`C` é o crédito médio de sucesso do corpus, **na mesma janela e com o mesmo predicado** de `n`,
obtido por query direta.

## Consequências

**Positivas**

- As quatro métricas passam a ser três eixos ortogonais mais uma evidência.
- **Mesmo estimador do `BR-01` do GameStats e da Regra 1 do Filmetriks** — um modelo mental para os
  três projetos do portfólio, onde só muda de onde vem o `C`.
- Reproduzível no papel: a ficha do operador mostra `s`, `n`, `C`, `m` e a janela.
- Prior e piso resolvem metades diferentes do problema, e a coincidência
  `RELIABILITY_MIN_CONCLUDED = RELIABILITY_PRIOR_WEIGHT = 10` é deliberada: no limiar exato, o prior
  carrega metade do peso.

**Negativas**

- Os scores **comprimem em ~90–99**, porque a indústria acerta ~96% das vezes. É a informação, não
  um defeito — mas exige não "corrigir" esticando a escala.
- `C` muda a cada run, o que obriga a persistir `reliabilityC`/`reliabilityM`/`windowStart` para o
  score ser explicável depois.
- Exige a ordem de derivação de `BR-13`: `C` por query direta **antes** de reescrever
  `provider_stats`. Ler `C` da tabela faria o score de hoje usar o `C` de ontem, sem erro nenhum
  aparecer.

## Alternativas recusadas

**Limite inferior de Wilson a 95%.** É o estimador correto para *ordenar* e um número péssimo para
*exibir*: diz que a Rocket Lab, com 60 de 65 voos, tem confiabilidade **83**. Não tem — tem 92,3, e
o 83 é uma afirmação sobre a nossa ignorância, não sobre o foguete. Um estreante 3/3 saindo como
**44** ao lado do nome de uma empresa real é indefensável numa tela.

**Laplace add-1.** Encolhe para 50%, não para a taxa do setor: joga um 3/3 impecável para **80,0**,
*abaixo* da média da indústria. Punir histórico perfeito por ser novo, empurrando para baixo da
média, é o contrário do correto — a melhor estimativa a priori para um foguete desconhecido é a taxa
base do setor, não uma moeda.

**Apenas piso de N, sem prior.** Cria penhasco (`n=9` → nada, `n=10` → valor cheio) e não faz nada
por quem está em `n=12`, que continua ruidoso.

**Apenas prior, sem piso.** Média posterior **nunca** consegue colocar 3/3 abaixo de 60/65, para
nenhum `m` — o estreante impecável ficaria em terceiro no ranking. Matematicamente correto, ruim
como produto.

**Reliability composto** (sucesso + recência + streak + foguete ativo) para "diferenciar" do cru.
Trocaria um número explicável por pesos inventados que ninguém valida, e mataria o ativo mais forte
do projeto: a ficha que mostra a conta. **A explicabilidade é o produto.**

**Decaimento temporal nas falhas antigas.** Genuinamente melhor em teoria, e custa uma constante.
Fora por dois motivos: destrói a reprodutibilidade no papel (o número muda todo dia sem dado novo),
e ADR 0007 já resolve o problema de fundo por corte limpo. Uma solução, não duas.

## Gatilho de revisão

`m` e o piso são **provisórios** e serão recalibrados contra o corpus real na Fase 5, com os valores
finais gravados em `03-regras-de-negocio.md` no mesmo commit. A escolha do **estimador** é
definitiva.
