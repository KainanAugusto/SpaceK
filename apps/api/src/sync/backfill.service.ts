import { Injectable, Logger } from "@nestjs/common";
import { mapLaunch } from "../spacedevs/spacedevs.mapper";
import { SpaceDevsClient } from "../spacedevs/spacedevs.client";
import { IngestRepository } from "./ingest.repository";
import { SyncCursorService } from "./sync-cursor.service";
import { SyncRunService } from "./sync-run.service";
import { BACKFILL_PAGE_LIMIT } from "./sync.constants";

const LANE = "backfill" as const;

export interface BackfillRunOptions {
  /** Para de buscar página nova após N requests NESTA chamada. Sem teto: até `completedAt`. */
  maxPages?: number | undefined;
  /** `--window=N`: reposiciona o cursor para o offset `N*limit` antes de rodar. */
  startOffset?: number | undefined;
  /** Ignora lock `running` não expirado. Uso manual, nunca em script. */
  force?: boolean | undefined;
}

export interface BackfillRunResult {
  completed: boolean;
  pagesFetched: number;
  rowsUpserted: number;
}

/**
 * O laço de docs/05-pipeline-de-dados.md, "Backfill retomável", ao pé da
 * letra: busca página, upsert numa transação, grava o cursor DEPOIS do
 * commit, repete. Retomável porque o cursor persiste; idempotente porque
 * todo upsert é por chave única — as duas provadas em
 * backfill.service.spec.ts, não por inspeção.
 */
@Injectable()
export class BackfillService {
  private readonly logger = new Logger(BackfillService.name);

  constructor(
    private readonly spaceDevsClient: SpaceDevsClient,
    private readonly ingestRepository: IngestRepository,
    private readonly syncCursorService: SyncCursorService,
    private readonly syncRunService: SyncRunService,
  ) {}

  async run(options: BackfillRunOptions = {}): Promise<BackfillRunResult> {
    // "Roda uma vez." Sem --window explícito, um backfill já completo é
    // no-op — nunca reaproveita um offset persistido de uma corrida anterior
    // para pedir páginas que não têm relação com ele. Sem esta guarda, rodar
    // o comando de novo por engano gasta requests reais pedindo offsets que
    // já foram cobertos, e pode repetir para sempre a cada chamada.
    if (options.startOffset === undefined) {
      const existingCursor = await this.syncCursorService.read(LANE);
      if (existingCursor?.completedAt) {
        this.logger.log(
          JSON.stringify({ event: "backfill_already_complete", completedAt: existingCursor.completedAt }),
        );
        return { completed: true, pagesFetched: 0, rowsUpserted: 0 };
      }
    }

    const run = await this.syncRunService.acquire(LANE, { force: options.force });

    if (options.startOffset !== undefined) {
      await this.syncCursorService.overrideOffset(LANE, options.startOffset);
    }

    let pagesFetched = 0;
    let rowsUpserted = 0;
    let completed = false;

    try {
      for (;;) {
        if (options.maxPages !== undefined && pagesFetched >= options.maxPages) break;

        const offset = await this.syncCursorService.currentOffset(LANE);
        const page = await this.spaceDevsClient.listLaunches({ offset, ordering: "net" }, LANE);
        pagesFetched++;

        const mapped = page.results.map(mapLaunch);
        rowsUpserted += await this.ingestRepository.upsertPage(mapped);

        // O cursor só avança DEPOIS do commit da página. Se o processo
        // morrer entre o commit e esta linha, a próxima corrida reprocessa a
        // MESMA página — inofensivo, porque o upsert é idempotente.
        const nextOffset = offset + BACKFILL_PAGE_LIMIT;
        await this.syncCursorService.advance(LANE, nextOffset);

        // Progresso incremental — sem isto, /meta/sync mostra pagesFetched:0
        // para uma corrida de horas que já processou dezenas de páginas.
        await this.syncRunService.updateProgress(run.id, {
          requestCount: pagesFetched,
          pagesFetched,
          rowsUpserted,
        });

        this.logger.log(
          JSON.stringify({ event: "backfill_page", offset, rowsInPage: mapped.length, rowsUpserted }),
        );

        if (page.next === null) {
          await this.syncCursorService.markCompleted(LANE);
          completed = true;
          break;
        }
      }

      await this.syncRunService.finish(run.id, {
        status: completed ? "success" : "partial",
        requestCount: pagesFetched,
        pagesFetched,
        rowsUpserted,
        rowsFailed: 0,
      });

      return { completed, pagesFetched, rowsUpserted };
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
}
