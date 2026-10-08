# ADRs

Decisão arquitetural registrada. **Inclui as recusadas** — saber o que foi avaliado e descartado
vale mais que saber o que foi aceito.

## Vocabulário de status

| Status | Significado |
|---|---|
| `proposto` | Em discussão. Não implementar ainda |
| `aceito` | Vale agora. É a norma |
| `substituído` | Um ADR mais novo tomou o lugar. **O arquivo antigo não é editado** |
| `descontinuado` | Não vale mais, e nada tomou o lugar |

## Regras

- Numeração de 4 dígitos, sequencial. **Número nunca é reaproveitado.**
- Substituir é **criar arquivo novo** que aponta para o antigo, e marcar o antigo como
  `substituído`. Nunca editar a decisão de um ADR aceito.
- Um ADR é exigido quando a decisão muda arquitetura, adiciona dependência estrutural, ou recusa
  algo que uma pessoa razoável proporia.

## Esqueleto

```markdown
# ADR NNNN — Título curto

**Status:** aceito · AAAA-MM-DD

## Contexto
## Decisão
## Consequências
**Positivas** / **Negativas**
## Alternativas recusadas
## Gatilho de revisão
```

## Índice

| ADR | Decisão | Status |
|---|---|---|
| [0001](0001-fonte-unica-launch-library-2.md) | Fonte única: Launch Library 2 | aceito |
| [0002](0002-sem-redis-sem-fila.md) | `@nestjs/schedule` + `SyncRun` como lock | aceito |
| [0003](0003-historia-completa-desde-1957.md) | História completa desde 1957 | aceito |
| [0004](0004-mapa-svg-projetado.md) | Mapa SVG projetado, sem tiles | aceito |
| [0005](0005-sem-massa-de-payload.md) | Sem massa de payload nem custo | aceito |
| [0006](0006-net-precision-primeira-classe.md) | `net_precision` de primeira classe | aceito |
| [0007](0007-identidade-de-provider-por-janela.md) | Identidade de operador por janela de 10 anos | aceito |
| [0008](0008-sem-autenticacao-no-mvp.md) | Sem autenticação no MVP | aceito |
| [0009](0009-reliability-bayesiano.md) | Reliability bayesiano, não Wilson | aceito |
| [0010](0010-sem-materialized-view.md) | Sem materialized view no MVP | aceito |
| [0011](0011-contrato-publicado-por-zod.md) | Contrato de resposta publicado a partir de Zod | aceito |
| [0012](0012-leitura-server-first-sem-tanstack-query.md) | Leitura server-first, sem TanStack Query | aceito |
| [0013](0013-movimento-sem-biblioteca.md) | Sistema de movimento sem biblioteca (CSS scroll-driven) | aceito |
