import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Vitest não carrega `.env` por padrão (diferente de `tsx`, que carrega). Os
 * specs de integração de `sync/` precisam de `DATABASE_URL` real. Parser
 * mínimo — não vale trazer uma dependência para ler `CHAVE=valor` por linha.
 */
function loadEnvFile(path: string): void {
  let content: string;
  try {
    content = readFileSync(path, "utf-8");
  } catch {
    return; // sem .env local (ex.: CI) — os specs de integração pulam sozinhos
  }

  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;

    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;

    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnvFile(join(__dirname, "..", "..", "..", ".env"));

/**
 * SOBRESCREVE `DATABASE_URL` com `TEST_DATABASE_URL`, incondicionalmente —
 * nunca "só se ausente". Todo `PrismaService` instanciado durante o teste lê
 * `DATABASE_URL` do schema (`env("DATABASE_URL")`); sobrescrever aqui, uma
 * vez, no setup, é o que garante que NENHUM spec — hoje ou escrito por
 * alguém no futuro — consiga se conectar ao banco de dev por engano.
 *
 * Existe porque já aconteceu o contrário: um spec de integração correu
 * `TRUNCATE` nas mesmas tabelas que um backfill real estava escrevendo ao
 * vivo, e apagou o progresso. Ver docs/09-convencoes.md.
 */
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
} else {
  throw new Error(
    "TEST_DATABASE_URL não está definido. Specs de integração NUNCA rodam contra " +
      "DATABASE_URL de dev — configure TEST_DATABASE_URL em .env (ver .env.example).",
  );
}
