# ADR 0011 — Contrato de resposta publicado a partir de Zod

**Status:** aceito · 2026-08-22

## Contexto

[`04-api.md`](../04-api.md) promete: *"O NestJS publica o schema; `apps/web` roda
`pnpm typegen` (`openapi-typescript`) e o arquivo gerado é commitado e nunca editado à mão."*

**Isso não estava acontecendo.** Descoberto ao começar a Fase 6: os controllers tinham apenas
`@ApiOperation` (título e descrição), nenhum `@ApiResponse` e nenhuma classe com `@ApiProperty`.
O documento OpenAPI saía assim:

```json
"responses": { "200": { "description": "" } },
"components": { "schemas": {} }
```

O `typegen` rodava, gerava e compilava — cumprindo literalmente o critério de aceite da Fase 3 —
mas produzia `content?: never` em toda rota. **507 linhas sem uma única forma de resposta.** O
frontend não tinha como ser tipado a partir do contrato, que é justamente o mecanismo que o
projeto escolheu para manter os dois lados em sincronia.

A causa é estrutural: as respostas eram `interface` TypeScript escritas à mão em
`common/api-types.ts`. Interface não existe em runtime, e o `@nestjs/swagger` só enxerga metadata
de runtime.

## Decisão

**A forma canônica de toda resposta é um schema Zod**, em `common/api-schemas.ts` (tipos
compartilhados) e `<módulo>/<módulo>.dto.ts` (envelopes por endpoint).

Uma definição alimenta três consumidores:

1. **O tipo TypeScript da API** — `api-types.ts` virou re-export de `z.infer`, nada escrito em
   paralelo ao schema (convenção de [`09`](../09-convencoes.md)).
2. **O documento OpenAPI** — `createZodDto` + `@ZodResponse` no controller, e
   `cleanupOpenApiDoc()` no `main.ts` resolvendo os schemas em `components.schemas`.
3. **O tipo do `apps/web`** — `typegen` sobre esse documento.

Dependência adicionada: `nestjs-zod@5.5.0` (peer `zod ^3.25`, `@nestjs/swagger ^11` — ambos já
atendidos pelo projeto, nenhuma versão existente precisou mudar).

## Consequências

**Positivas**

- **O compilador prova o contrato.** `@ZodResponse` erra em tempo de compilação se o retorno do
  método divergir do schema publicado. Não é documentação que envelhece — é documentação que
  quebra o build quando mente.
- O `schema.d.ts` do web foi de 507 linhas de cascas vazias para 1.751 linhas de tipos reais,
  incluindo os literais de enum: `countdownMode: "exact" | "hour" | "day" | "window"`. `BR-08`
  passou a ser garantia de tipo no frontend, não convenção.
- `/api/docs` virou superfície de avaliação de verdade — é vitrine de portfólio.
- Uma definição a menos para divergir: a interface escrita à mão sumiu.

**Negativas**

- Mais uma dependência na API, e um passo a mais ao criar endpoint (schema + DTO, não só o tipo
  de retorno).
- `z.infer` em schema aninhado produz mensagem de erro pior que interface nomeada quando algo não
  bate.

## Alternativas recusadas

**Pacote `packages/contracts` compartilhado**, com `api-types.ts` movido para lá e importado
pelos dois apps. Resolveria a tipagem do web imediatamente e sem dependência nova. Recusada
porque **deixaria o Swagger vazio** — e `/api/docs` é superfície de avaliação num projeto de
portfólio, além de ser o mecanismo que [`04`](../04-api.md) documenta. Também mudaria a
estrutura de `CLAUDE.md`, que descreve dois workspaces.

**Classes DTO com `@ApiProperty`**, o caminho idiomático do `@nestjs/swagger`. Recusada por
duplicação: cada campo apareceria uma vez na interface e outra no decorator, com o compilador
incapaz de detectar divergência entre as duas. É exatamente o modo de falha que este ADR existe
para fechar.

**Publicar também os query params.** Tentado e revertido no mesmo trabalho: o conversor
`zodV3ToOpenAPI` exportado pelo `nestjs-zod` está **deprecado** ("will be removed in a future
version, since zod v4 adds built-in support"), e além disso disparava `TS2589` (instanciação de
tipo profunda demais) com os schemas de query reais do projeto. Construir sobre API deprecada
para um ganho que o frontend não precisa hoje é o oposto da restrição de não over-engineering.
Os query params seguem documentados nas tabelas de [`04`](../04-api.md).

## Gatilho de revisão

**A migração para Zod v4.** A v4 traz `z.toJSONSchema()` nativo, e o próprio `nestjs-zod` sinaliza
que o conversor v3 vai sair. Quando o projeto subir para Zod v4, revisitar se a ponte ainda é
necessária ou se o suporte nativo substitui `createZodDto` — e, aí sim, publicar os query params
pelo caminho não-deprecado.
