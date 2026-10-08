import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { DeltaService } from "./delta.service";
import { DerivedService } from "./derived.service";
import { DimensionsService } from "./dimensions.service";
import { ReconcileService } from "./reconcile.service";
import { UpcomingNearService } from "./upcoming-near.service";

const UTC = { timeZone: "UTC" };

/**
 * Só a cadência dos crons — zero lógica de negócio aqui (docs/09,
 * "sync.scheduler.ts: @Cron entries only"). Cada método chama a lane e, se
 * ela gravou linha, dispara `derived` — que nunca é incremental (BR-03
 * depende de todos os operadores), então é sempre "rodar tudo de novo",
 * nunca "atualizar só o que mudou".
 *
 * `SYNC_ENABLED=false` desliga todo cron — usar numa segunda instância
 * (o orçamento só está correto com um processo por IP por banco, ADR 0002).
 */
@Injectable()
export class SyncScheduler {
  private readonly logger = new Logger(SyncScheduler.name);

  constructor(
    private readonly upcomingNearService: UpcomingNearService,
    private readonly deltaService: DeltaService,
    private readonly reconcileService: ReconcileService,
    private readonly dimensionsService: DimensionsService,
    private readonly derivedService: DerivedService,
  ) {}

  private get enabled(): boolean {
    return process.env.SYNC_ENABLED !== "false";
  }

  @Cron("*/15 * * * *", { name: "upcoming_near", ...UTC })
  async handleUpcomingNear(): Promise<void> {
    if (!this.enabled) return;
    await this.guarded("upcoming_near", async () => {
      const { rowsUpserted } = await this.upcomingNearService.run();
      return rowsUpserted;
    });
  }

  @Cron("20 */3 * * *", { name: "delta", ...UTC })
  async handleDelta(): Promise<void> {
    if (!this.enabled) return;
    await this.guarded("delta", async () => {
      const { rowsUpserted } = await this.deltaService.run();
      return rowsUpserted;
    });
  }

  @Cron("40 4 * * 0", { name: "reconcile", ...UTC })
  async handleReconcile(): Promise<void> {
    if (!this.enabled) return;
    await this.guarded("reconcile", async () => {
      const { rowsUpserted } = await this.reconcileService.run();
      return rowsUpserted;
    });
  }

  @Cron("50 5 * * 0", { name: "dimensions", ...UTC })
  async handleDimensions(): Promise<void> {
    if (!this.enabled) return;
    await this.guarded("dimensions", async () => {
      const { rocketConfigsUpserted, providersUpserted } = await this.dimensionsService.run();
      return rocketConfigsUpserted + providersUpserted;
    });
  }

  /** Roda a lane, dispara `derived` só se algo foi gravado, nunca deixa o cron matar o processo. */
  private async guarded(laneName: string, lane: () => Promise<number>): Promise<void> {
    try {
      const rowsUpserted = await lane();
      if (rowsUpserted > 0) {
        await this.derivedService.run();
      }
    } catch (error) {
      this.logger.error(
        JSON.stringify({
          event: "cron_lane_failed",
          lane: laneName,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }
}
