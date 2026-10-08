import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.spec.ts"],
    setupFiles: ["./test/setup-env.ts"],
    // Specs de integração compartilham UM banco de teste mutável
    // (TEST_DATABASE_URL) e fazem TRUNCATE em beforeEach. Arquivos de spec
    // em paralelo == dois TRUNCATE concorrentes nas mesmas tabelas ==
    // deadlock real do Postgres (achado rodando a suíte inteira, não só um
    // arquivo por vez). Sequencial é a correção simples; múltiplos bancos de
    // teste por worker seria over-engineering para este tamanho de suíte.
    fileParallelism: false,
  },
});
