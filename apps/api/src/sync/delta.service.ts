import { Injectable, Logger } from "@nestjs/common";
import { mapLaunch } from "../spacedevs/spacedevs.mapper";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { IngestRepository } from "./ingest.repository";
import { SyncCursorService } from "./sync-cursor.service";
import { SyncRunService } from "./sync-run.service";
import { BACKFILL_PAGE_LIMIT, DELTA_MAX_PAGES } from "./sync.constants";

const LANE = "delta" as const;

export interface DeltaRunResult {
  exhausted: boolean;
  pagesFetched: number;
  rowsUpserted: number;
}

/**
 * `?last_updated__gte=<watermark>&ordering=last_updated&mode=normal&limit=100`,
 * teto de `DELTA_MAX_PAGES`. A marca d'água só avança quando o passe ESGOTA
 * as páginas — nunca no teto. Avançar depois de ler só parte perde dado para
 * sempre e nada levanta erro; é o bug mais difícil de detectar do pipeline
 * (docs/05).
 */
@Injectable()
export class DeltaService {
  private readonly logger = new Logger(DeltaService.name);

  constructor(
    private readonly spaceDevsClient: SpaceDevsClient,
    private readonly ingestRepository: IngestRepository,
    private readonly syncCursorService: SyncCursorService,
    private readonly syncRunService: SyncRunService,
  ) {}

  async run(
    options: { force?: boolean; maxPages?: number | undefined } = {},
  ): Promise<DeltaRunResult> {
    const run = await this.syncRunService.acquire(LANE, {
      force: options.force,
    });
    const watermark =
      (await this.syncCursorService.readWatermark(LANE)) ??
      (await this.defaultWatermark());

    let pagesFetched = 0;
    let rowsUpserted = 0;
    let exhausted = false;
    // `gte`, não `gt`, propositalmente: se um lote inteiro do lado da LL2
    // compartilha o mesmo `last_updated`, avançar 1ms além do maior valor
    // visto arriscaria pular uma linha com o mesmo timestamp que caiu numa
    // posição de página diferente. Reprocessar a borda é inofensivo (upsert
    // idempotente); perder uma linha por engano de fronteira não é.
    let maxLastUpdatedSeen = watermark;

    try {
      for (
        let pageIndex = 0;
        pageIndex < (options.maxPages ?? DELTA_MAX_PAGES);
        pageIndex++
      ) {
        const page = await this.spaceDevsClient.listLaunches(
          {
            last_updated__gte: watermark.toISOString(),
            ordering: "last_updated",
            offset: pageIndex * BACKFILL_PAGE_LIMIT,
          },
          LANE,
        );
        pagesFetched++;

        const mapped = page.results.map(mapLaunch);
        rowsUpserted += await this.ingestRepository.upsertPage(mapped);

        for (const item of page.results) {
          const lastUpdated = new Date(item.last_updated);
          if (lastUpdated > maxLastUpdatedSeen)
            maxLastUpdatedSeen = lastUpdated;
        }

        if (page.next === null) {
          exhausted = true;
          break;
        }
      }

      if (exhausted) {
        await this.syncCursorService.advanceWatermark(LANE, maxLastUpdatedSeen);
      } else {
        this.logger.warn(
          JSON.stringify({
            event: "delta_capped",
            pagesFetched,
            message:
              "teto de páginas atingido antes de esgotar — watermark NÃO avançou",
          }),
        );
      }

      await this.syncRunService.finish(run.id, {
        status: exhausted ? "success" : "partial",
        requestCount: pagesFetched,
        pagesFetched,
        rowsUpserted,
        rowsFailed: 0,
      });

      return { exhausted, pagesFetched, rowsUpserted };
    } catch (error) {
      await this.syncRunService.finish(run.id, {
        status: "failed",
        requestCount: pagesFetched,
        pagesFetched,
        rowsUpserted,
        rowsFailed: 0,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Se `delta` nunca rodou e `backfill` já completou, a história até aquele
   * instante já está integralmente coberta — provada exaustiva por
   * `backfill.service.spec.ts`, via um mecanismo diferente (paginação por
   * `net`, sem teto de páginas). Começar `delta` em época reprocessaria os
   * mesmos ~8 mil registros por um caminho capado em `DELTA_MAX_PAGES`, e
   * como o passe NUNCA avança a marca d'água truncado (ver acima), ficaria
   * preso reprocessando a mesma janela para sempre — achado em produção após
   * o primeiro backfill completo: 8 passes seguidos, mesma página, watermark
   * sempre null. `backfill` nunca ter rodado (dev com fixtures, ou disaster
   * recovery antes do seed) cai em época, como antes.
   */
  private async defaultWatermark(): Promise<Date> {
    const backfillCursor = await this.syncCursorService.read("backfill");
    return backfillCursor?.completedAt ?? new Date(0);
  }
}
