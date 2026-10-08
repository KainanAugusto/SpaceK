# 08 — Decisões

Índice dos ADRs e resumo do que foi recusado. Convenções de ADR em [`adr/README.md`](adr/README.md).

> **Antes de propor Redis, materialized views, uma segunda fonte, ML, autenticação, massa de
> payload ou um leaderboard all-time:** já foi avaliado e recusado. O motivo está aqui.

## ADRs

| ADR | Decisão | Status |
|---|---|---|
| [0001](adr/0001-fonte-unica-launch-library-2.md) | Fonte única: Launch Library 2 | aceito |
| [0002](adr/0002-sem-redis-sem-fila.md) | `@nestjs/schedule` + `SyncRun` como lock | aceito |
| [0003](adr/0003-historia-completa-desde-1957.md) | História completa desde 1957 | aceito |
| [0004](adr/0004-mapa-svg-projetado.md) | Mapa SVG projetado, sem tiles | aceito |
| [0005](adr/0005-sem-massa-de-payload.md) | Sem massa de payload nem custo | aceito |
| [0006](adr/0006-net-precision-primeira-classe.md) | `net_precision` como cidadão de primeira classe | aceito |
| [0007](adr/0007-identidade-de-provider-por-janela.md) | Identidade de operador por janela de 10 anos | aceito |
| [0008](adr/0008-sem-autenticacao-no-mvp.md) | Sem autenticação nem usuário no MVP | aceito |
| [0009](adr/0009-reliability-bayesiano.md) | Reliability bayesiano, não Wilson | aceito |
| [0010](adr/0010-sem-materialized-view.md) | Sem materialized view no MVP | aceito |

## Recusado — resumo

| Ideia | Por quê | Onde |
|---|---|---|
| Segunda fonte de dados (Gunter's, JSR) | Scraping, normalização e manutenção permanentes para um número decorativo | ADR 0001 |
| Redis / cache externo | Banco com menos de 10 mil linhas. Agregação é query ao vivo | ADR 0002 |
| BullMQ / Kafka / fila | Instância única, `@nestjs/schedule`, `SyncRun` como lock | ADR 0002 |
| Worker em processo separado | Exigiria lock entre processos — complexidade que 8 mil linhas não justificam | ADR 0002 |
| Janela histórica curta (últimos 5 anos) | A história completa cabe em 80 requests e é mais impressionante pelo mesmo custo | ADR 0003 |
| MapLibre + tiles externos | Afrouxaria o CSP, dependeria de provedor de tiles, quebraria se o provedor caísse | ADR 0004 |
| Globo 3D | Bundle grande, trabalhoso no mobile, e roubaria o foco do projeto | ADR 0004 |
| Massa de payload e custo por kg | Os campos não existem na LL2 | ADR 0005, `BR-15` |
| Contador universal com segundos | 86% dos futuros não têm precisão para isso | ADR 0006, `BR-08` |
| Leaderboard all-time por operador | Identidade de agência é suja no histórico | ADR 0007, `BR-07` |
| Mapa de aliases de linhagem curado | Passivo permanente de curadoria num projeto onde a taxonomia não é o produto | ADR 0007 |
| Autenticação, usuários, favoritos | Nada no produto exige identidade. Estado de filtro vive na URL | ADR 0008 |
| Wilson lower bound como Reliability | Ótimo para ordenar, indefensável para exibir (Rocket Lab sairia como 83) | ADR 0009 |
| Laplace add-1 | Encolhe para 50%, não para a taxa do setor | ADR 0009 |
| Score composto multi-sinal | Pesos inventados e invalidáveis. Mata a explicabilidade, que é o produto | ADR 0009, `BR-04` |
| Decaimento temporal no Reliability | Destrói a reprodutibilidade no papel; `BR-07` já resolve por corte limpo | `BR-03` |
| Materialized views | `COUNT`/`GROUP BY` sobre 8 mil linhas é sub-milissegundo | ADR 0010 |
| ML, embeddings, pgvector | As métricas são determinísticas **por design** — é o diferencial | `00-produto.md` |
| Elasticsearch / Meilisearch | `pg_trgm` + `unaccent` resolvem | `02-modelo-de-dados.md` |
| Previsão de data de lançamento | Sem histórico de remarcação; adivinhar data é o oposto da tese | `BR-15` |
| Detecção de anomalia | ~10 falhas por ano no mundo. Não há população | `03-regras-de-negocio.md` |

## Divergências deliberadas dos projetos irmãos

Duas, e as duas viram ADR porque contradizem padrão estabelecido no `GameStats`:

| Divergência | Justificativa |
|---|---|
| **Sem materialized view** (o `GameStats` tem 5) | O `GameStats` tem ~20 mil jogos e calcula percentil e window function. O SpaceK tem < 10 mil linhas e agregações `COUNT`/`GROUP BY`. View aqui é mais um passo no sync, mais uma fonte de dado velho, mais um jeito de quebrar — sem ganho medível (ADR 0010) |
| **i18n como seção de `06`, não arquivo próprio** (o `Filmetriks` tem `07-I18N.md`) | O `Filmetriks` localiza conteúdo do TMDB. Aqui o dado da LL2 é só em inglês e **permanece** em inglês — o i18n cobre moldura e formatação. É um problema genuinamente menor |
