import { readFileSync } from "node:fs";
import { join } from "node:path";

const FIXTURES_DIR = __dirname;

/** Lê e faz `JSON.parse` de um arquivo em `__fixtures__/real/` ou `/adversarial/`. */
export function loadFixture(relativePath: string): unknown {
  return JSON.parse(readFileSync(join(FIXTURES_DIR, relativePath), "utf-8"));
}

export function loadFixtures(relativePaths: readonly string[]): unknown[] {
  return relativePaths.map(loadFixture);
}
