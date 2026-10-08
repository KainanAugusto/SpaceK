-- Remove o valor `recent` do enum SyncLane. docs/05-pipeline-de-dados.md decide
-- que a lane não precisa existir: last_updated__gte no passe `delta` já
-- captura lançamentos recentes que mudaram de status, sem gastar orçamento
-- numa lane própria. Enum divergente do que a doc diz é o mesmo problema que
-- código divergente de doc: o próximo agente implementa em cima do errado.
--
-- Postgres não tem `ALTER TYPE ... DROP VALUE` — o padrão é recriar o tipo.
-- Seguro aqui porque nenhuma linha usa 'recent' (verificado antes de escrever
-- esta migration: sync_runs, api_requests e sync_cursors, todas com 0).

ALTER TYPE "SyncLane" RENAME TO "SyncLane_old";

CREATE TYPE "SyncLane" AS ENUM ('backfill', 'upcoming_near', 'delta', 'reconcile', 'dimensions', 'derived');

ALTER TABLE "sync_runs" ALTER COLUMN "lane" TYPE "SyncLane" USING ("lane"::text::"SyncLane");
ALTER TABLE "sync_cursors" ALTER COLUMN "lane" TYPE "SyncLane" USING ("lane"::text::"SyncLane");
ALTER TABLE "api_requests" ALTER COLUMN "lane" TYPE "SyncLane" USING ("lane"::text::"SyncLane");

DROP TYPE "SyncLane_old";
