# ADR 0010 — Sem materialized view no MVP

**Status:** aceito · 2026-08-18

## Contexto

O projeto irmão `GameStats` usa **cinco materialized views**, refrescadas `CONCURRENTLY` ao fim do
sync, e documenta uma ordem obrigatória de sete passos na derivação. É um padrão estabelecido do
portfólio, e a expectativa natural é repetir aqui.

Mas o `GameStats` tem motivo: ~20 mil jogos, e agregações que envolvem percentil e window function.

Aqui o corpus é **menor que 10 mil linhas** e as agregações do produto são `COUNT` e `GROUP BY` com
`WHERE` — lançamentos por ano, distribuição por órbita, contagem por operador.

## Decisão

**Nenhuma materialized view no MVP.** Toda agregação é query ao vivo.

A única estrutura pré-computada é a tabela `provider_stats`, e ela existe por um motivo diferente:
as métricas derivadas **ordenam ranking**, e ordenação precisa de coluna. Não é cache de query
lenta.

## Consequências

**Positivas**

- Um passo menos no sync, e uma fonte menos de dado velho.
- **Filtro composto funciona sem exceção.** Uma view não serve query filtrada — na Analytics, com
  seis filtros que compõem, cada combinação precisaria de caminho próprio, ou de uma view por
  combinação. Query ao vivo não tem esse problema, e a Analytics é justamente onde os filtros vivem.
- Não há divergência possível entre "o número da view" e "o número da query".
- Menos SQL cru para manter, e nenhuma armadilha de índice único obrigatório para
  `REFRESH CONCURRENTLY`.

**Negativas**

- **Divergência declarada de um padrão do portfólio**, que precisa ser justificada em code review —
  é para isso que este ADR existe.
- Se o corpus crescer muito, ou se aparecer uma agregação com percentil, a decisão precisa ser
  revisitada.
- Cada request de analytics faz o trabalho de agregação de novo. Mitigado pelo cache HTTP: o banco é
  imutável entre syncs, então o ETag é exato e `If-None-Match` devolve `304` **sem executar query**
  (`04-api.md`).

## Alternativas recusadas

**Duas views para o caso não-filtrado** (`launches por ano`, `provider stats`), com fallback para
query ao vivo quando há filtro. Foi a opção considerada mais seriamente. Recusada porque introduz
**dois caminhos de código para a mesma resposta** — e dois caminhos divergem. O ganho seria de
milissegundos sobre 8 mil linhas.

**Redis como cache de agregação.** ADR 0002. Adiciona infraestrutura para um problema que não está
medido.

## Gatilho de revisão

**Explícito e mensurável: p95 de qualquer endpoint agregado acima de 200 ms.** Aí entra view, e este
ADR é substituído por outro que registre a medição que motivou a mudança.
