import eslint from "@eslint/js";
import prettier from "eslint-config-prettier";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/.next/**",
      "**/node_modules/**",
      "**/coverage/**",
      "**/prisma/migrations/**",
      "**/components/ui/**",
      "**/next-env.d.ts", // gerado pelo Next.js — o boilerplate dele mesmo dispara triple-slash-reference
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    // A DI do NestJS resolve a dependência pelo metadata emitido do tipo do
    // parâmetro de construtor, então a classe injetada tem que ser importada
    // como VALOR. Sem informação de tipo, a regra não distingue isso de um
    // import só-de-tipo e pediria `import type`, que quebraria a injeção.
    // Cobre os sufixos de arquivo injetável da convenção (docs/09).
    files: ["apps/api/src/**/*.{controller,service,module,client,repository,interceptor,scheduler}.ts"],
    rules: { "@typescript-eslint/consistent-type-imports": "off" },
  },
  {
    // Arquivos de configuração em ESM rodam no Node e usam `process`.
    files: ["**/*.config.mjs", "**/next.config.mjs"],
    languageOptions: { globals: { process: "readonly" } },
  },
);
