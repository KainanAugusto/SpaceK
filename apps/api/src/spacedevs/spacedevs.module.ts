import { Module } from "@nestjs/common";
import { RateLimiterService } from "./rate-limiter.service";
import { SpaceDevsClient } from "./spacedevs.client";
import { HttpTransport } from "./transport/http.transport";
import type { SpaceDevsTransport } from "./transport/transport.interface";

export const SPACEDEVS_TRANSPORT = Symbol("SPACEDEVS_TRANSPORT");

/**
 * Provider do processo da api (cron interno, ADR 0002). Sempre HttpTransport
 * aqui — nunca um env var trocando para FixtureTransport na aplicação viva,
 * porque esquecer de trocar de volta rodaria fixture como se fosse produção
 * em silêncio. `sync:backfill --from-fixtures` (Fase 2) compõe
 * SpaceDevsClient com FixtureTransport manualmente, fora do DI do Nest.
 */
@Module({
  providers: [
    RateLimiterService,
    { provide: SPACEDEVS_TRANSPORT, useFactory: (): SpaceDevsTransport => new HttpTransport() },
    {
      provide: SpaceDevsClient,
      inject: [SPACEDEVS_TRANSPORT, RateLimiterService],
      useFactory: (transport: SpaceDevsTransport, rateLimiter: RateLimiterService) =>
        new SpaceDevsClient(transport, rateLimiter),
    },
  ],
  exports: [SpaceDevsClient, RateLimiterService],
})
export class SpaceDevsModule {}
