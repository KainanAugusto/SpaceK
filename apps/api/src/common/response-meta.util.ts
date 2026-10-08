import type { PrismaService } from "../prisma/prisma.service";
import { computeCoverage } from "../meta/rules/coverage";
import { classifyStaleness } from "../meta/rules/staleness";
import { countDataHealth } from "./data-health.util";
import { getLastSuccessfulUpsertAt } from "./last-successful-sync.util";
import type { ResponseMeta } from "./api-types";

/**
 * Rótulo padrão para endpoints sem janela de ranking própria (launches,
 * pads, facets). BR-07 só restringe RANKING de operador a 10 anos — listar
 * ou detalhar lançamento não tem essa restrição.
 */
export const FULL_HISTORY_WINDOW_LABEL = "1957–presente";

/** Rótulo obrigatório de todo ranking de operador na janela padrão — BR-07. */
export const PROVIDER_RANKING_WINDOW_LABEL = "Últimos 10 anos";

function readDataSource(): ResponseMeta["dataSource"] {
  const raw = (process.env.SYNC_DATA_SOURCE ?? "LIVE").toUpperCase();
  if (raw === "DEV_MIRROR") return "dev_mirror";
  if (raw === "FIXTURES") return "fixtures";
  return "live";
}

/**
 * O bloco `meta` que todo endpoint de negócio devolve (BR-13). Distinto do
 * relatório completo de `/meta/sync`: aqui só o essencial para a UI declarar
 * frescor e amostra — o detalhe por lane fica exclusivamente em `/meta/sync`.
 */
export async function buildResponseMeta(
  prisma: PrismaService,
  windowLabel: string,
  now: Date = new Date(),
): Promise<ResponseMeta> {
  const [lastSuccessfulUpsertAt, lastFailedRun, launchAggregate, launchCount, dataHealth, integrityProbe] =
    await Promise.all([
      getLastSuccessfulUpsertAt(prisma),
      prisma.syncRun.findFirst({ where: { status: "failed" }, orderBy: { startedAt: "desc" } }),
      prisma.launch.aggregate({ _min: { net: true }, _max: { net: true } }),
      prisma.launch.count(),
      countDataHealth(prisma, now),
      prisma.integrityProbe.findUnique({ where: { id: 1 } }),
    ]);

  const contractHealth: ResponseMeta["contractHealth"] =
    lastFailedRun && (!lastSuccessfulUpsertAt || lastFailedRun.startedAt > lastSuccessfulUpsertAt)
      ? "degraded"
      : "ok";

  return {
    generatedAt: now.toISOString(),
    lastSyncedAt: lastSuccessfulUpsertAt?.toISOString() ?? null,
    staleness: classifyStaleness(lastSuccessfulUpsertAt, now),
    contractHealth,
    dataSource: readDataSource(),
    windowLabel,
    coverage: computeCoverage({
      launchCount,
      expectedCount: integrityProbe?.remoteCount ?? null,
      fromNet: launchAggregate._min.net ?? null,
      toNet: launchAggregate._max.net ?? null,
      backfillCompletedAt: (await prisma.syncCursor.findUnique({ where: { lane: "backfill" } }))
        ?.completedAt ?? null,
    }),
    dataHealth,
  };
}
