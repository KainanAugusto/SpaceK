# 00 — Produto

## O problema

Existem dezenas de sites que respondem "qual é o próximo lançamento". Todos mostram um contador
regressivo, e quase todos mostram esse contador com precisão de segundos **inclusive quando a
data do lançamento é conhecida apenas por ano**. É informação apresentada com uma confiança que
ela não tem.

E nenhum deles responde a pergunta seguinte: *quem está lançando, com que frequência, com que
taxa de sucesso, e o que mudou nos últimos anos.*

## O produto

**SpaceK — Space Intelligence.** Um painel sobre a atividade de lançamentos espaciais, construído
sobre o histórico completo da Launch Library 2 — de Sputnik 1 (1957) até os lançamentos
programados.

A tese, e o critério de corte de escopo:

> Não "qual é o próximo lançamento", mas **"explore o histórico, o mercado e as tendências dos
> lançamentos espaciais"**.

Toda feature tem que se justificar por uma destas quatro perguntas:

| Pergunta | Área | Entrega |
|---|---|---|
| 🚀 O que vem? | **Home** | Próximo lançamento com precisão honesta, esta semana, números do período |
| 🌎 O que existe? | **Launches** e **Map** | Catálogo filtrável e mapa dos sítios de lançamento |
| 🏢 Quem é bom nisso? | **Companies** | Ranking de operadores e ficha individual com a aritmética à vista |
| 📈 O que mudou? | **Analytics** | Séries por ano, distribuição por órbita, comparação entre operadores |

Não existe uma quinta pergunta. Ideia nova vai para [`07-roadmap.md`](07-roadmap.md).

## O posicionamento

Dois diferenciais, e os dois são sobre honestidade de dado — não sobre volume de features.

**1. A incerteza é exibida, não escondida.** Medimos: de 100 lançamentos futuros na LL2, apenas
**14** têm data precisa até a hora ou melhor. 37 têm precisão de *ano*. O SpaceK mostra o que
sabe com a precisão que tem: contador tickando para quem merece, `Agosto 2026` para quem só tem
mês, `2026 (TBD)` para quem só tem ano. Isso está em [`BR-08`](03-regras-de-negocio.md).

**2. As métricas são explicáveis no papel.** Não há IA, não há modelo, não há peso inventado. O
Reliability Score é uma média bayesiana de duas linhas, e a ficha do operador mostra os insumos
(`s`, `n`, o prior `C`, o peso `m`, a janela) para que qualquer pessoa refaça a conta. Uma
métrica que não se explica é uma métrica que não se defende.

## A "inteligência" sem IA

Quatro números derivados, cada um respondendo uma pergunta diferente:

| Métrica | Pergunta | Regra |
|---|---|---|
| **Reliability** | Quão bem esse operador voa? | [`BR-03`](03-regras-de-negocio.md) |
| **Success Rate** (cru) | Qual a evidência por trás do score? | [`BR-04`](03-regras-de-negocio.md) |
| **Momentum** | Está acelerando ou desacelerando? | [`BR-05`](03-regras-de-negocio.md) |
| **Cadence** | Quanto voa, em lançamentos por mês? | [`BR-06`](03-regras-de-negocio.md) |

Reliability e Success Rate não são duas métricas: são um número e o insumo dele. O cru aparece
sempre ao lado, com o `n`, e **nunca** ordena ranking. O motivo está em `BR-04`.

## Não-objetivos

Declarados, não pendentes. Cada um tem justificativa em [`08-decisoes.md`](08-decisoes.md).

- **Não é um site de countdown.** O contador existe, é uma parte pequena, e é honesto.
- **Não prevê data de lançamento.** Não temos histórico de remarcação, e adivinhar data é
  exatamente o tipo de número que o produto existe para não produzir.
- **Não é notícia.** Sem feed, sem artigo, sem sentimento de mercado.
- **Não tem massa de payload nem custo por kg.** Os campos não existem na fonte. Não há slot na
  UI para eles ([`BR-15`](03-regras-de-negocio.md), ADR 0005).
- **Não tem login.** Sem usuário, sem favorito, sem notificação. Estado de filtro vive na URL.
- **Não cobre astronauta, espaçonave nem estação espacial.** A LL2 tem esses dados; estão fora do
  escopo das quatro perguntas.
- **Não usa IA.** As métricas são determinísticas *por design* — é o diferencial, não uma
  limitação.

## Restrições

| Restrição | Consequência |
|---|---|
| **15 requests/hora** na LL2 (anônimo, medido) | Determina a arquitetura de ingestão inteira. Ver [`05`](05-pipeline-de-dados.md) |
| Zero serviço pago | Um VPS, `docker compose`, Postgres. Sem Redis, sem fila, sem serviço gerenciado |
| Solo, tempo limitado | Não over-engineering é **requisito**, não preferência |
| Fonte única | Um contrato, um modo de falha, uma política de degradação |

## O que é sucesso

- A home é uma página que alguém abriria todo dia — e o que faz isso é o "This Week in Space",
  não o contador.
- Nenhum número na tela é indefensável. Para todo número exibido existe uma regra `BR-xx` com
  fórmula, e uma tela que mostra os insumos.
- Com a LL2 fora do ar por um dia, o site funciona inteiro e diz a idade do dado.
- Um revisor de portfólio consegue ver, em `GET /meta/sync`, o teto de 15 requests/hora sendo
  respeitado em tempo real.
