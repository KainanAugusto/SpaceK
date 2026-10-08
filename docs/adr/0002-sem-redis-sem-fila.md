# ADR 0002 — `@nestjs/schedule` e `SyncRun` como lock, sem Redis e sem fila

**Status:** aceito · 2026-08-18

## Contexto

O sync tem cinco lanes com cadências diferentes, um backfill longo que precisa ser retomável, e um
orçamento de 15 requests/hora que **nenhum caminho de código pode furar**.

O projeto irmão `dependency-intelligence` resolve isso com BullMQ + Redis + um processo worker
separado. Ele tem motivo: analisa dependências sob demanda, com concorrência real e trabalho
imprevisível por job.

Aqui o trabalho é o oposto: previsível, sequencial, e **deliberadamente lento** — o gargalo é o
teto de 15 req/h, não a CPU.

## Decisão

`@nestjs/schedule` com `timeZone: 'UTC'`, rodando **dentro do processo da api**. Instância única.

- **Lock:** a tabela `sync_runs`. Uma lane em `running` bloqueia outra da mesma lane. Lock parado
  além de 2 h é assumido por takeover, e o anterior marcado `failed`.
- **Cursor:** a tabela `sync_cursors`, uma linha por lane.
- **Rate limiter:** a tabela `api_requests` — um ledger, contado por janela móvel de uma hora.

Sem Redis, sem BullMQ, sem worker separado.

## Consequências

**Positivas**

- Menos duas peças de infraestrutura para subir, monitorar e fazer backup.
- **O ledger sobrevive a restart.** Um contador em memória — ou em Redis sem persistência — reseta
  no deploy e fura o teto de 15/h sem ninguém perceber, porque a LL2 não avisa: ela só devolve
  `429`.
- O ledger, de graça, vira a **prova auditável** que `GET /meta/sync` expõe. A restrição mais
  difícil do projeto passa a ser visível.
- Estado do sync é consultável com SQL. Depurar é um `SELECT`, não um `redis-cli`.

**Negativas**

- **Instância única deixa de ser preferência e passa a ser requisito de correção.** O ledger é por
  banco e o limite da LL2 é por IP: escalar a api para duas réplicas com `SYNC_ENABLED=true` conta
  o orçamento duas vezes e fura o teto real. Está documentado em `05` e `10`, e mitigado por
  `SYNC_ENABLED=false`.
- Sem retry automático de fila. Cada lane trata o próprio erro, e `status = partial` é o mecanismo
  de continuação.
- Um passe longo ocupa o event loop da api. Aceitável: as lanes são pequenas e o trabalho é
  esperar rede, não computar.

## Alternativas recusadas

**Redis como cache de leitura.** O banco tem menos de 10 mil linhas; agregação é sub-milissegundo
(ADR 0010). Cache aqui seria uma segunda fonte de dado velho para resolver um problema que não
existe.

**BullMQ para o backfill.** O backfill é um laço sequencial de 80 páginas com um cursor. Fila
adicionaria serialização de job, worker, e coordenação de lock — para executar algo que já é
sequencial por construção.

**Worker em processo separado, sem fila.** Exigiria coordenação de lock entre processos, que é
exatamente a complexidade que o corpus não justifica.

**Cron do sistema (`crontab`) chamando a CLI.** Perderia o lock em banco, o ledger compartilhado e
a observabilidade via `/meta/sync`.

## Gatilho de revisão

Se o produto passar a precisar de trabalho sob demanda disparado por usuário (não é o caso: não há
login e não há análise pedida), ou se o orçamento subir a ponto de a ingestão virar
CPU-bound — nenhum dos dois está no horizonte.
