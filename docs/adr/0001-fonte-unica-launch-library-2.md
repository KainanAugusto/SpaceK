# ADR 0001 — Fonte única: Launch Library 2

**Status:** aceito · 2026-08-18

## Contexto

O produto precisa de lançamentos com operador, foguete, sítio com coordenada, órbita, status e
imagem, cobrindo o máximo de história possível.

A Launch Library 2 (The Space Devs), versão 2.3.0, foi medida durante o planejamento e cobre
**100% do escopo desenhado**: 7.964 lançamentos de Sputnik 1 (1957) até os programados,
`pad.latitude`/`longitude` numéricos, `mission.orbit`, `launch_service_provider`,
`rocket.configuration.families[]`, `image` com crédito e licença.

Existem outras fontes públicas (Gunter's Space Page, Jonathan's Space Report) que cobrem o que a
LL2 não tem — notadamente massa de payload.

## Decisão

**Uma fonte: a LL2 2.3.0.** Todo dado do produto vem dela. Nenhum campo do produto depende de uma
segunda fonte.

Todo acesso passa por `apps/api/src/spacedevs/`, que é o único lugar do código que conhece
`ll.thespacedevs.com` e o único que conhece o shape de resposta da LL2.

## Consequências

**Positivas**

- Um contrato para validar, um modo de falha, uma política de degradação.
- Um único orçamento de request para administrar — e ele é apertado (15/h), então isso importa.
- `net_precision`, `status` e os contadores pré-agregados vêm de uma fonte coerente consigo mesma.
- A LL2 entrega contadores próprios (`agency_launch_attempt_count`) que servem de **oráculo de
  validação** do nosso pipeline de graça.

**Negativas**

- **Sem massa de payload e sem custo de lançamento.** Os campos não existem na LL2, e isso corta
  uma seção que estava no esboço original do produto (ADR 0005, `BR-15`).
- Indisponibilidade da LL2 significa dado velho — mitigado por o Postgres ser a fonte de verdade da
  leitura e pelo banner de frescor (`BR-13`).
- Erro de dado na LL2 é erro de dado no produto. Mitigado por não "corrigir" com heurística:
  discordância entre `status` e `net` vira `ORPHAN` e é contada, não adivinhada (`BR-01`).

## Alternativas recusadas

**Combinar LL2 com Gunter's Space Page ou JSR para obter massa de payload.** Exigiria scraping de
HTML, normalização de nomenclatura de missão entre fontes, e manutenção permanente de um parser
frágil — tudo isso para um número decorativo numa página de detalhe. O escopo é grande, o valor de
produto é pequeno, e o risco de manutenção é permanente.

**Espelhar a LL2 e enriquecer com fontes secundárias sob demanda.** Mesma objeção, mais um caminho
de rede no request de usuário — que ADR 0002 e a arquitetura de leitura descartam.

## Gatilho de revisão

Uma segunda fonte entra em discussão se, e somente se, o produto ganhar uma pergunta que a LL2 não
responde **e** essa pergunta sobreviver ao filtro das quatro perguntas de `00-produto.md`.
