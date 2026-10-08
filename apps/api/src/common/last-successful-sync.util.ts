import type { PrismaService } from "../prisma/prisma.service";

/**
 * Único ponto que define "quando foi o último upsert bem-sucedido" — usado
 * por `/meta/sync` (frescor, BR-13) e pelo `EtagInterceptor` (o banco é
 * imutável entre syncs, então este instante é o que torna o ETag exato).
 *
 * `MAX(launches.updated_at)`, não "o `SyncRun` mais recente com status
 * success/partial". Achado rodando o backfill real: ele leva ~6h com pausas
 * de orçamento entre rajadas, e o `SyncRun` só vira `success` no final — a
 * primeira versão desta função reportava `staleness: critical` a hora
 * inteira em que o backfill estava ativamente gravando página atrás de
 * página, porque olhava para o STATUS DO PROCESSO, não para o DADO. Cada
 * página já é uma transação committada (docs/05) — `updated_at` da própria
 * linha É o sinal de frescor; não precisa esperar o job terminar.
 *
 * Escopo atual: só a tabela `launches`, porque toda página da lane
 * `backfill`/`delta` sempre grava pelo menos um lançamento na mesma
 * transação. Se a Fase 4 adicionar uma lane que só atualiza dimensão (ex.:
 * `dimensions` sem tocar `launches`), este `MAX` precisa crescer para
 * `GREATEST` sobre as tabelas relevantes — não antes disso ser real.
 */
export async function getLastSuccessfulUpsertAt(prisma: PrismaService): Promise<Date | null> {
  const rows = await prisma.$queryRaw<{ max: Date | null }[]>`
    SELECT max(updated_at) AS max FROM launches
  `;
  return rows[0]?.max ?? null;
}
