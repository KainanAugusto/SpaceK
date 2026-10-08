import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { cleanupOpenApiDoc } from "nestjs-zod";
import { AppModule } from "./app.module";
import { ProblemExceptionFilter } from "./common/problem-exception.filter";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });
  app.getHttpAdapter().getInstance().disable("x-powered-by");

  app.setGlobalPrefix("api");
  app.useGlobalFilters(new ProblemExceptionFilter());
  // Sem ValidationPipe: a validação é Zod, por endpoint. Ver docs/09-convencoes.md.
  app.enableCors({
    origin: process.env.APP_BASE_URL ?? "http://localhost:3002",
  });
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle("SpaceK API")
    .setDescription(
      "Launch analytics over the complete Launch Library 2 archive. " +
        "Business rules are canonical in docs/03-regras-de-negocio.md.",
    )
    .setVersion("0.1.0")
    .build();

  // `cleanupOpenApiDoc` resolve os schemas Zod dos DTOs em `components.schemas`.
  // Sem ele o documento sai com `responses.200` vazio, e o `typegen` do
  // apps/web gera tipos sem forma nenhuma. Ver docs/04-api.md.
  const document = cleanupOpenApiDoc(
    SwaggerModule.createDocument(app, swaggerConfig),
  );
  SwaggerModule.setup("api/docs", app, document, {
    jsonDocumentUrl: "api/docs-json",
  });

  const port = Number(process.env.API_PORT ?? 3003);
  await app.listen(port);

  new Logger("bootstrap").log(
    JSON.stringify({
      event: "api_started",
      port,
      docs: `http://localhost:${port}/api/docs`,
      syncEnabled: process.env.SYNC_ENABLED !== "false",
      dataSource: process.env.SYNC_DATA_SOURCE ?? "LIVE",
      hourlyLimit: process.env.LL2_HOURLY_LIMIT ?? "15",
    }),
  );
}

void bootstrap();
