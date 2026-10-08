import { Module } from "@nestjs/common";
import { EtagInterceptor } from "./etag.interceptor";

/**
 * Interceptors compartilhados que precisam de DI (PrismaService) — não dão
 * para instanciar com `new` direto num `@UseInterceptors()`. Módulo de
 * leitura importa este para poder usar `EtagInterceptor`.
 */
@Module({
  providers: [EtagInterceptor],
  exports: [EtagInterceptor],
})
export class CommonModule {}
