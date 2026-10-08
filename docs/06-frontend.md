# 06 — Frontend

Next.js App Router · TypeScript strict · Tailwind v4 · shadcn/ui · `next-intl` · `d3-geo` +
`world-atlas` para o mapa.

**Leitura é server-first**: Server Component + `fetch`, com error boundary por rota. Sem TanStack
Query — a API já entrega `ETag` e `Cache-Control`, e o estado de filtro vive na URL
([ADR 0012](adr/0012-leitura-server-first-sem-tanstack-query.md)).

Este documento cobre **estrutura, estados e honestidade de dado**. Estética — paleta, tipografia,
escala, grid — vive em [`../design.md`](../design.md) e é mantida pelo dono do projeto.

## Tipos vêm do contrato, sempre

`pnpm --filter @spacek/web typegen` gera `src/lib/api/schema.d.ts` a partir do Swagger, e o arquivo
é **commitado e nunca editado à mão**. `src/lib/api/types.ts` só dá apelidos amigáveis a
`components["schemas"]` — nenhum tipo de resposta é escrito no web.

Isso funciona porque a API publica os schemas a partir de Zod
([ADR 0011](adr/0011-contrato-publicado-por-zod.md)). Campo que muda na API vira erro de
compilação aqui, não bug em runtime.

## Estrutura

```
apps/web/src/
├── app/[locale]/
│   ├── page.tsx                    Home
│   ├── loading.tsx                 Skeleton compartilhado da navegação
│   ├── error.tsx                   Erro recuperável sem mensagem interna
│   ├── launches/page.tsx           Launches — tabela filtrável
│   ├── launches/[slug]/page.tsx    Mission detail
│   ├── companies/page.tsx          Ranking de operadores
│   ├── companies/[slug]/page.tsx   Ficha do operador
│   ├── map/page.tsx                Launch map
│   └── analytics/page.tsx          Analytics
├── components/
│   ├── ui/                         shadcn — não editar à mão, regerar
│   ├── countdown/                  a assinatura: BR-08 tornado visível
│   ├── charts/
│   ├── map/
│   └── data-health/                fonte, amostra e sincronização UTC
├── lib/
│   ├── api/                        cliente + tipos gerados do Swagger (commitados)
│   ├── format/                     wrappers de Intl
│   └── hooks/
└── messages/
    ├── en.json
    └── pt-BR.json
```

## Inventário de páginas

### Home — `/[locale]`

Um request: `GET /overview`.

| Bloco | Conteúdo | Regra |
|---|---|---|
| Introdução | Amostra visível e quatro perguntas que levam às áreas do produto | `BR-13` |
| Hero | Próximo lançamento, contador **ciente de precisão**, foguete, missão, sítio, operador, órbita | `BR-08` `BR-09` |
| This Week | Timeline rolante `−3 d`/`+7 d` | `BR-08` |
| Últimos 12 meses | Sucesso / parcial / falha, por contagem | `BR-02` `BR-12` |
| Lançamentos por ano | Barras, últimos 20 anos, ano corrente marcado como parcial | `BR-12` |
| Top operadores | 10 por atividade, com reliability ao lado | `BR-03` `BR-04` |
| Resumo do mapa | Contagem de sítios e países, link para `/map` | — |

**Estados obrigatórios:** loading (skeleton com a mesma altura do conteúdo, sem salto de layout) ·
erro (o que falhou e o que fazer) · amostra e sincronização (`BR-13`) · hero em fallback (rótulo
de `BR-09` degrau 4).

Não existe estado vazio na home: `BR-09` garante que sempre há um herói.

### Launches — `/[locale]/launches`

Tabela com filtros: busca, ano, operador, país do sítio, foguete, órbita, status, resultado.

- **Todo filtro vive na URL.** Voltar no navegador restaura o estado. Link é compartilhável.
- Mudanças de filtro usam `push`; idioma usa `replace` preservando a consulta. Busca aguarda
  400 ms, aceita 2–200 caracteres e acompanha o estado da URL ao voltar no navegador.
- Os controles são desabilitados durante a navegação e anunciam a atualização dos resultados.
- O seletor de ano de Launches respeita o intervalo da API, 1957 até ano UTC atual + 5.
- Paginação, 25 por página.
- Coluna de data usa o tratamento de `BR-08` — futuro com precisão de ano mostra `2026 (TBD)`, não
  uma data inventada.

**Estados:** loading · **vazio com os filtros ativos nomeados e um botão de limpar** · erro ·
amostra e sincronização.

### Mission detail — `/[locale]/launches/[slug]`

Status · data com precisão · janela quando relevante · operador · foguete (família, reusável, voo
inaugural) · sítio com país · órbita · missão (tipo, descrição) · `failReason` quando houve falha ·
`agencyAttemptCount` rotulado como número da LL2 · imagem com crédito e licença.

**Sem link de webcast.** `vid_urls` vem vazio em toda amostra verificada — não construir a seção.

**Não existe seção PAYLOAD.** A LL2 não tem massa de payload (`BR-15`, ADR 0005). O espaço é
ocupado por MISSION e ROCKET.

### Companies — `/[locale]/companies`

Ranking, default por atividade. Ordenação alternável entre atividade, reliability, total, cadence,
momentum.

Cada linha: nome, país, `412 voados · +7 planejados` (`BR-01`), reliability com o cru ao lado
(`400/410 · 97,6%`), momentum com as duas contagens (`45 vs 38`), cadence.

- Operador abaixo do piso aparece em bloco separado `Histórico insuficiente`, **sem porcentagem**.
- Momentum abaixo do piso: **linha oculta**, não zerada.
- A UI exibe `globalSuccessRate` — para onde todo mundo está sendo encolhido. É o que transforma o
  score de mágico em explicável.
- **Não existe aba de ranking all-time** (`BR-07`).

### Ficha do operador — `/[locale]/companies/[slug]`

Tudo do ranking, mais: bloco `audit` com `C`, `m`, janela e `computedAt` — **a aritmética à
vista**; lançamentos por ano; foguetes e órbitas usados; recentes e próximos;
`llConsecutiveSuccesses` rotulado como número da LL2 (`BR-10`).

Operador `historical` mostra `contagem · AAAA–AAAA · pico: N em AAAA` e **nenhum** reliability.

### Launch Map — `/[locale]/map`

SVG projetado no app: `world-atlas` (TopoJSON do Natural Earth, vem no pacote) + `d3-geo`. Zero
request externo, zero API key, compatível com CSP `'self'` (ADR 0004).

Marcadores respondem a foco, Enter e espaço. Uma lista nativa dos mesmos locais oferece uma
alternativa por teclado e toque, inclusive no celular, sem depender de acertar pontos pequenos.
O painel anuncia a seleção e omite a data do último voo quando ela não está registrada.

250 pads no máximo — não precisa clustering. Filtros de ano, operador, status, país.

**`omittedWithoutCoordinates` é exibido**, não escondido: plataformas marítimas e alguns sítios
históricos não têm lat/long, e mapa que descarta ponto em silêncio mente sobre volume (`BR-11`).

### Analytics — `/[locale]/analytics`

Filtros compostos: intervalo de anos, operador, país, foguete e órbita. Gráficos: lançamentos por ano com
decomposição de resultado; distribuição por órbita; comparação entre operadores.

Anos invertidos em uma URL são normalizados; os seletores só oferecem intervalos válidos.
Afirmações de pico e participação descrevem a amostra filtrada. A comparação declara que o
score de confiabilidade continua na janela de 10 anos de cada operador, mesmo quando os
filtros selecionam uma amostra menor.

**Todo gráfico exibe `scope.launchCount`** — o denominador filtrado (`BR-13`).

## Estados obrigatórios — a regra geral

Toda superfície trata loading, vazio, erro e dado ausente. A atualização de 2026-10-08 mantém
frescor operacional em `/meta/sync` e exibe a data UTC na declaração de amostra, sem alarme de atraso.

| Estado | Exigência |
|---|---|
| Loading | Skeleton com a altura final. Sem salto de layout |
| Vazio | Diz **por que** está vazio (quais filtros) e oferece a ação de saída |
| Erro | Diz o que falhou e o que fazer. Nunca a mensagem crua da API. Passa por i18n |
| Sincronização | Data exata UTC e amostra; fonte não-live identificada |
| **Dado ausente** | `BR-11` — `null` esconde, nunca vira `0` |

Erro: `error.tsx` por rota. O `code` da RFC 7807 vai para o log; a tela mostra texto de i18n —
nunca a mensagem crua da API. A recuperação oferece tentar novamente, limpar a consulta quando
há filtros na URL e voltar à visão geral. Indisponibilidade não é tratada como resultado vazio.
O cliente aborta a leitura após 8 segundos, preserva `next.revalidate` e não faz `retry` automático:
o caminho de leitura não alcança a LL2
([`01`](01-arquitetura.md)), então a única falha possível é o Postgres, onde retry não ajuda
([ADR 0012](adr/0012-leitura-server-first-sem-tanstack-query.md)).

`meta.contractHealth` e `meta.staleness` ficam disponíveis para operação em `/meta/sync`.
O layout usa `connection()` para deixar consultas fora do build, mantendo os TTLs de leitura;
`proxy.ts` aplica o locale. Links internos usam a navegação de `next-intl`, compatível com
o `basePath` da publicação.

`LiveRefresh` atualiza a rota a cada minuto em abas visíveis e online, preservando filtros, scroll
e estado de componente. Só consulta dados locais: nunca fala com LL2. TTLs: quente 60 s,
catálogo/detalhe/agregados 300 s, facets 3.600 s. A fonte próxima sincroniza a cada 15 minutos.
Identidade navy/mint/cyan e componentes responsivos estão especificados em `design.md`.

## Honestidade de dataviz

Não é preferência estética; é o que o produto vende.

1. **Nunca truncar o eixo Y** para dramatizar diferença. Reliability comprime em ~90–99 e
   **é assim que deve aparecer** (`BR-03`) — a compressão é a informação.
2. **Todo eixo rotulado**, com unidade.
3. **Toda amostra declarada.** `scope.launchCount` visível, não em tooltip (`BR-13`).
4. **Órbita desconhecida é fatia rotulada**, nunca descartada — descartar infla todas as outras
   (`BR-11`).
5. **Ano parcial é tracejado e rotulado.** Projeção só com `elapsed ≥ 0,25` (`BR-12`).
6. **Gráfico com afirmação.** Cada um carrega uma frase de uma linha que é verdadeira no dado. Se
   não dá para escrever a frase, o gráfico não tem por que existir.
7. **Escala de cor consistente** entre gráficos: sucesso, parcial, falha e pendente têm sempre a
   mesma cor no produto inteiro.
8. **Gráfico largo rola dentro do próprio container** (`overflow-x: auto`). O `body` nunca rola
   horizontalmente.

As barras anuais mostram escala a partir de zero, unidade e descrição textual dos resultados.
Distribuições dimensionam a escala depois de agregar a linha "Outros"; uma contagem zero não
ganha largura artificial. Barras horizontais se reorganizam em duas linhas no celular, mantendo
nome, contagem e porcentagem. A comparação explicita a escala 0–100%.

## Movimento

`components/motion/` — CSS scroll-driven nativo, sem biblioteca ([ADR 0013](adr/0013-movimento-sem-biblioteca.md)).
Escopo deliberadamente pequeno: só Home e Analytics, por decisão do dono.

| Primitivo | Mecanismo | Onde | Server/Client |
|---|---|---|---|
| `Reveal` | `animation-timeline: view()` | entrada de gráficos e cards | Server |
| `Parallax` | `animation-timeline: scroll()` | só o hero da Home | Server |
| `ScrollProgress` | `animation-timeline: scroll(root)` | Analytics, Mission detail | Server |
| `Pin` + `useActiveStep` | `position: sticky` + `IntersectionObserver` | scrollytelling do Analytics | `Pin` é Server; o hook é Client |

**Todo efeito nasce atrás de um guard duplo**: `@supports (animation-timeline: …)` **e**
`@media (prefers-reduced-motion: no-preference)`. Fora do guard — Firefox stable (sem suporte
nativo até ago/2026) ou `prefers-reduced-motion: reduce` — o elemento renderiza no **estado final
estático**, nunca `opacity: 0`. Sem isso, quem pede menos movimento veria conteúdo ausente, não
conteúdo sem animação — o oposto do que a preferência pede.

Regra dura: `Parallax` só no hero. Nada de scroll-jacking, nada de smooth-scroll global — o
produto pede clareza, não sensação de inércia.

No celular, o gráfico do scrollytelling permanece no fluxo para não cobrir o texto. A
preferência de movimento reduzido também desliga animações de skeleton e transições comuns.

## O contador — a assinatura da interface

`components/countdown/` é o componente mais importante do produto, porque é onde a tese fica
visível.

O servidor manda `countdownMode` (`BR-08`). **O componente nunca deriva o modo de `netPrecision`.**

| `countdownMode` | Comportamento |
|---|---|
| `exact` | tica a cada segundo — `T− 04:21:32` |
| `hour` | tica a cada minuto — `T− 2d 04h 21m` |
| `day` | estático — `em 5 dias · 21 ago 2026` |
| `window` | estático — `Agosto 2026` · `Q4 2026` · `2026 (TBD)` · `Data a definir` |

Mais três comportamentos obrigatórios:

- **`net` passa com a página aberta** → para em `T− 00:00:00`, troca para `Janela aberta`. **Nunca
  conta negativo.**
- **`isAwaitingResult`** → `Aguardando resultado`, **nunca** renderiza como falha (`BR-01`).
- **Sempre exibe a idade do dado** (`atualizado há 42 min`, de `llLastUpdated`). Um contador
  tickando insinua dado fresco; com 15 requests/hora ele tem até uma hora de idade.

`prefers-reduced-motion` desliga o tick de segundos e mostra resolução de minuto.

## i18n

**EN + PT-BR**, `next-intl`, rotas `app/[locale]/`.

> **O dado da LL2 é só em inglês e permanece em inglês.** `missionName`, `missionDescription`,
> nome de operador, de foguete e de pad **não são traduzidos**. Um agente que tentar traduzir
> `missionDescription` está errado.

O i18n cobre exatamente três coisas:

| Camada | Exemplo |
|---|---|
| Moldura da UI | labels, títulos, navegação, botões, estados vazios, mensagens de erro |
| Vocabulário de enum | `success` → `Successful` / `Bem-sucedido`; `tbd` → `TBD` / `A definir` |
| Formatação | `Intl.NumberFormat`, `Intl.DateTimeFormat`, `Intl.RelativeTimeFormat`, `Intl.DisplayNames` para país |

Regras:

- **Zero texto visível hardcoded em componente.** Chave em `messages/`, sempre.
- **Zero número ou data formatado à mão.** Sempre `Intl`, com o locale ativo. Separador decimal de
  PT-BR é vírgula e isso não se resolve com `toFixed`.
- Chave no padrão `namespace.subnamespace.chave` — `launch.countdown.windowOpen`.
- País vem como código ISO da API e é traduzido por `Intl.DisplayNames`. A API **não** manda nome
  de país traduzido.
- Datas exibidas em UTC com o fuso indicado, ou no fuso do sítio de lançamento quando a página é
  sobre o sítio — nunca no fuso do navegador sem rótulo.
- Página nova exige as duas mensagens no mesmo commit. Chave faltando em `pt-BR.json` é bug, não
  fallback aceitável.

## Responsividade

| Breakpoint | Alvo |
|---|---|
| 360–767 | Uma coluna. Tabela vira lista de cards. Gráfico rola no container |
| 768–1023 | Duas colunas onde couber |
| ≥ 1024 | Layout cheio |

O piso é **360 px**. Toda página é verificada nele, não só a home.

O cabeçalho oferece menu com as áreas até 767 px, rota ativa e alternância claro/escuro.
Controles de filtros e paginação reservam 44 px de altura; a paginação quebra em linhas no
celular. Nomes longos de operadores podem quebrar sem empurrar as métricas para fora da tela.

## Piso de qualidade

Não se anuncia, se cumpre:

- Foco de teclado **visível**, e toda ação alcançável por teclado.
- `prefers-reduced-motion` respeitado — inclusive no contador.
- Contraste conferido nos dois temas.
- Sem erro de console em produção.
- Lighthouse acessibilidade ≥ 95 em toda rota.
- Imagem sempre com `alt`; imagem de missão é decorativa quando o nome já está no texto ao lado.

## Atribuição — obrigação de licença

- `Data provided by The Space Devs — Launch Library 2`, com **link ativo**, em toda página que
  exibe dado da LL2. Não `<span>`, não `pointer-events: none`.
- Imagem exibida acompanha `credit` e nome/link da licença. `credit` nulo → **omitir a linha**,
  nunca "by null" (`BR-11`).
- `singleUse: true` → não usar em card de listagem.
- Imagem é **hotlink**. `unoptimized` no `next/image`, para que nenhum byte seja copiado para a
  nossa origem (`BR-14`).

## O que não fazer

- Recalcular métrica no frontend. A API entrega número pronto.
- Derivar `countdownMode` de `netPrecision` no cliente.
- Renderizar `null` como `0`, `0%`, `—` ou `0 kg`.
- Descartar a fatia de órbita desconhecida.
- Texto visível fora de `messages/`.
- Formatar número ou data sem `Intl`.
- Editar `components/ui/` à mão — é gerado pelo shadcn, regerar.
- Traduzir dado vindo da LL2.
- Exibir dado de mirror ou fixture sem o banner de `dataSource`.
