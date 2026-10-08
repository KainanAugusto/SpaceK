# Documentação — SpaceK

Documentação do sistema, em PT-BR. Código e identificadores em EN.

> **Antes de propor Redis, materialized views, uma segunda fonte de dados, ML, autenticação ou
> massa de payload:** essas ideias já foram avaliadas e recusadas. Está em
> [`08-decisoes.md`](08-decisoes.md) e nos ADRs, com o motivo de cada recusa.

## Ordem de leitura

| # | Documento | O que responde |
|---|---|---|
| 00 | [`00-produto.md`](00-produto.md) | O que é, para quem, e o que deliberadamente não é |
| 01 | [`01-arquitetura.md`](01-arquitetura.md) | Como as peças se ligam e quais são os limites entre elas |
| 02 | [`02-modelo-de-dados.md`](02-modelo-de-dados.md) | Schema, índices, o que não é armazenado |
| 03 | [`03-regras-de-negocio.md`](03-regras-de-negocio.md) | **Canônico.** Toda fórmula, peso e limiar |
| 04 | [`04-api.md`](04-api.md) | Contrato HTTP, erros, cache |
| 05 | [`05-pipeline-de-dados.md`](05-pipeline-de-dados.md) | LL2, orçamento de requests, backfill, cron |
| 06 | [`06-frontend.md`](06-frontend.md) | Páginas, estados obrigatórios, dataviz, i18n |
| 07 | [`07-roadmap.md`](07-roadmap.md) | Fases, critério de aceite, fora de escopo |
| 08 | [`08-decisoes.md`](08-decisoes.md) | Índice de ADRs e o que foi recusado |
| 09 | [`09-convencoes.md`](09-convencoes.md) | Nomenclatura, TypeScript, testes, commits |
| 10 | [`10-operacoes.md`](10-operacoes.md) | Subir local, deploy em VPS, backup |

[`../design.md`](../design.md) é o sistema visual e é **mantido pelo dono do projeto**. Não
escrever conteúdo visual nele.

## ADRs

| ADR | Decisão | Status |
|---|---|---|
| [0001](adr/0001-fonte-unica-launch-library-2.md) | Fonte única: Launch Library 2 | aceito |
| [0002](adr/0002-sem-redis-sem-fila.md) | `@nestjs/schedule` + `SyncRun` como lock, sem Redis nem fila | aceito |
| [0003](adr/0003-historia-completa-desde-1957.md) | Armazenar a história completa desde 1957 | aceito |
| [0004](adr/0004-mapa-svg-projetado.md) | Mapa SVG projetado, sem tiles externos | aceito |
| [0005](adr/0005-sem-massa-de-payload.md) | Sem massa de payload nem custo | aceito |
| [0006](adr/0006-net-precision-primeira-classe.md) | `net_precision` como cidadão de primeira classe | aceito |
| [0007](adr/0007-identidade-de-provider-por-janela.md) | Identidade de provider resolvida por janela de 10 anos | aceito |
| [0008](adr/0008-sem-autenticacao-no-mvp.md) | Sem autenticação nem tabela de usuário no MVP | aceito |
| [0009](adr/0009-reliability-bayesiano.md) | Reliability por média bayesiana, não Wilson | aceito |
| [0010](adr/0010-sem-materialized-view.md) | Sem materialized view no MVP | aceito |

Convenções de ADR em [`adr/README.md`](adr/README.md).

## Manutenção

Mudança de código sem o documento correspondente no mesmo commit é o modo de falha mais caro
deste projeto. A tabela normativa está em [`../CLAUDE.md`](../CLAUDE.md#o-que-exige-atualizar-documentação-junto).

| Mudou | Atualize junto |
|---|---|
| Fórmula, peso, limiar | `03-regras-de-negocio.md` |
| Schema, índice, migration | `02-modelo-de-dados.md` |
| Endpoint, param, resposta | `04-api.md` |
| Cron, orçamento, lane de sync | `05-pipeline-de-dados.md` |
| Página, estado, chave de i18n | `06-frontend.md` |
| Decisão estrutural | novo ADR em `adr/` |
