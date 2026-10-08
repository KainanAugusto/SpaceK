# ADR 0012 — Leitura server-first, sem TanStack Query

**Status:** aceito · 2026-08-22

## Contexto

[`06-frontend.md`](../06-frontend.md) e [`09-convencoes.md`](../09-convencoes.md) especificavam
TanStack Query com `retry: 2` e error boundary por rota. Essa escolha foi escrita na Fase 0,
**antes** de duas coisas existirem:

1. O **cache HTTP da API**, construído na Fase 3 de propósito: `ETag` exato (o banco é imutável
   entre syncs) e `Cache-Control` por rota, com `If-None-Match` devolvendo `304` sem executar a
   query de negócio.
2. A decisão de que **todo estado de filtro vive na URL** — exigência do próprio `06`, para que o
   botão voltar funcione e o link seja compartilhável.

Juntas, essas duas fazem o caso de uso do TanStack Query encolher até quase nada: mudar filtro é
navegar, navegar é render no servidor, e o servidor já tem cache HTTP correto.

## Decisão

**Leitura em Server Component com `fetch`, e error boundary por rota via `error.tsx`.** Sem
TanStack Query no MVP.

O cliente (`lib/api/client.ts`) passa `next: { revalidate }` por rota, com valores que **espelham
o `Cache-Control` de [`04`](../04-api.md)** — a constante `REVALIDATE` existe para que os dois
sejam alterados no mesmo commit.

## Consequências

**Positivas**

- **Um cache, não dois.** Um cache de cliente por cima do cache HTTP significa duas políticas de
  invalidação para o mesmo dado, e a chance de a tela mostrar algo que o servidor já considera
  velho.
- Menos JavaScript no cliente: o painel é majoritariamente leitura, e leitura vira HTML.
- O trabalho de `ETag`/`Cache-Control` da Fase 3 passa a ser usado de verdade, em vez de
  contornado.
- Estado de filtro na URL deixa de ter duas fontes (URL e cache do cliente) para sincronizar.

**Negativas**

- **Divergência declarada de dois documentos do projeto**, que precisam ser atualizados junto —
  é para isso que este ADR existe.
- Mudança de filtro custa um round-trip ao servidor. Mitigado pelo router cache do Next e por
  `useTransition` nos controles, mas é mais lento que um refetch em memória.
- Sem `retry` automático: uma falha transitória vira error boundary na primeira tentativa. Aceito
  porque a API não alcança a LL2 no caminho de leitura ([`01`](../01-arquitetura.md)) — ela só
  falha se o Postgres cair, e nesse caso o retry não ajudaria.

## Alternativas recusadas

**TanStack Query como especificado.** Recusada pelos motivos acima. Não é objeção à biblioteca —
é que a arquitetura escolhida (server-first + cache HTTP + estado na URL) já ocupa o espaço dela.

**Client Components com `useEffect` + `fetch`.** Pior em tudo: sem cache, sem streaming, com
waterfall, e reintroduz o problema de estado duplicado.

## Gatilho de revisão

**Surgir superfície genuinamente interativa sem navegação** — por exemplo, um filtro de mapa que
precise reconsultar sem trocar a URL, ou polling ao vivo do `/meta/sync` numa tela de operação.
Aí TanStack Query entra **só naquela superfície**, e este ADR é substituído por outro que registre
o caso concreto que motivou.
