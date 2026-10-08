# Design

> **Aprovado pelo dono do projeto em 2026-08-27.** Escrito na Fase 6.1 do frontend
> (`docs/07-roadmap.md`), refinado com uma segunda opinião do Google Stitch (nota no fim do
> documento) antes da aprovação. Os tokens já estavam aplicados em
> `apps/web/src/app/globals.css` como rascunho; a partir daqui são definitivos — mudança de valor
> passa pela mesma disciplina de qualquer outra decisão de produto, não é mais rascunho livre.

## Tese

**Cor é dado, nunca decoração.** A interface inteira é essencialmente monocromática — fundo,
texto, borda, muted, tudo em cinza neutro. As únicas quatro cores do produto são
`success` / `partial_failure` / `failure` / `pending`, e elas só aparecem em cima de um resultado
real. Não existe "azul da marca" em botão nem link — interação é sublinhado e contraste, não matiz.

A consequência prática: quando algo na tela tem cor, significa alguma coisa. Isso é o oposto de um
dashboard corporativo genérico (paleta viva o tempo todo, cor de marca em todo botão) e o oposto de
um site de countdown (visual excitado, urgência fabricada). É a mesma disciplina que `BR-03` aplica
a número — "a compressão é a informação" — aplicada a cor.

**A incerteza é a assinatura.** 86% dos lançamentos futuros não têm precisão de segundo. O
componente mais importante do produto (`components/countdown/`) é o que torna isso visível, e a
tipografia de dado — algarismo monoespaçado, largura fixa — existe para que ele pareça um
instrumento de painel, não uma imitação de countdown de foguete de filme.

## Paleta

### Neutros (moldura da UI)

Base OKLCH do shadcn/ui `new-york`, mantida — já testada para contraste AA nos dois temas, e
mudar cinza neutro por cinza neutro não compraria identidade nenhuma. O que muda é **como raro**
o cinza vira algo mais escuro/claro: pouquíssimos níveis de elevação, para reforçar a leitura de
painel plano, não de cards flutuantes com sombra.

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `background` | `oklch(1 0 0)` | `oklch(0.145 0 0)` | fundo da página |
| `foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` | texto primário |
| `muted-foreground` | `oklch(0.556 0 0)` | `oklch(0.708 0 0)` | texto secundário, legenda, eixo |
| `border` | `oklch(0.922 0 0)` | `oklch(1 0 0 / 10%)` | divisor, contorno de tabela |

**Tema padrão: escuro.** Já configurado (`defaultTheme="dark"` no `ThemeProvider`). Um painel de
telemetria em fundo escuro é o registro visual certo para o domínio — e é onde o algarismo
monoespaçado do contador lê melhor. Claro continua completo, alternável, não é cidadão de
segunda classe.

### Estado do domínio — a única cor real

Mapeamento obrigatório (`docs/06-frontend.md`), a mesma escala em **todo** gráfico do produto.
Os matizes de sucesso/falha foram escolhidos deliberadamente **fora** do par verde/vermelho puro
— verde-azulado e vermelho-alaranjado são mais distinguíveis para as formas mais comuns de
daltonismo (deuteranopia/protanopia) do que a dupla clássica. Mesmo assim, **nunca é a única
codificação**: todo gráfico do produto já rotula a fatia por texto (regra 6 de honestidade de
dataviz, `docs/06`), cor nunca carrega sozinha o significado.

Valores do **tema claro** abaixo (fundo branco); o escuro usa a mesma família de matiz/croma com
`L` mais alto, para manter contraste no sentido oposto — os dois pares foram checados com a
fórmula de contraste da WCAG (via canvas, cor real renderizada, não a string OKLCH) contra o
respectivo fundo, com o piso em **4.5:1** (AA, texto normal), a régua mais estrita que qualquer
uso destas cores vai ter — texto, badge ou legenda.

| Token | OKLCH (claro) | Contraste vs. fundo | Amostra | Significa |
|---|---|---|---|---|
| `status-success` | `oklch(0.50 0.15 152)` | 5,48:1 | verde-azulado | `success` |
| `status-partial` | `oklch(0.45 0.14 75)` | 7,58:1 | âmbar | `partial_failure` — meio crédito, `BR-02` |
| `status-failure` | `oklch(0.52 0.20 25)` | 6,10:1 | vermelho-alaranjado | `failure` |
| `status-pending` | `oklch(0.45 0.05 250)` | 7,37:1 | azul-acinzentado, quase neutro | `go`/`tbd`/`tbc`/`hold` — ainda não é resultado |
| `status-unknown` | `oklch(0.55 0.01 250)` | 4,86:1 | cinza puro, sem matiz | `BR-11` — órbita desconhecida, dado ausente. Nunca uma cor "de resultado" |

No escuro, os mesmos quatro (mais claros, para o mesmo papel contra fundo escuro) já passavam
folgado (6,3:1 a 10,4:1) desde a primeira tentativa — o teste pegou o problema real, que era só do
lado claro: as três primeiras tentativas de `success`/`partial`/`pending` no tema claro reprovavam
AA (`partial` chegou a **2,53:1**, abaixo até do piso de 3:1 para elemento não-textual). Os valores
acima são a correção, medida, não estimada.

`pending` é **quase** neutro de propósito: ainda não aconteceu, não é um resultado para comemorar
ou lamentar — a cor mal se destaca do cinza da moldura. `unknown` não tem matiz nenhum, para nunca
ser confundido com uma das quatro categorias reais.

Já implementado em `globals.css`, os dois temas.

## Tipografia

Três famílias, cada uma com um trabalho:

| Papel | Família | Por quê |
|---|---|---|
| Display (H1, herói) | **Space Grotesk** | geométrica, confiante, levemente técnica — sem parecer capa de revista nem terminal |
| Corpo e UI | **Inter** | a face de UI mais testada do ecossistema web hoje; `tabular-nums` disponível quando número aparece em frase |
| Dado — tabela, contador, coordenada | **JetBrains Mono** | monoespaçada por construção: **nenhum dígito troca de largura ao mudar**. É o que impede o contador de "vibrar" a cada tick, e o que faz `T− 04:21:32`, `SLC-40` e `2026-123A` lerem como painel de instrumento |

Todas as três self-hosted via `next/font/google` (zero request externo, zero CLS por
font-swap) — variable fonts, um único `<link>` de peso nenhum, `font-display: swap`.

Sem isto, a alternativa seria a fonte de sistema padrão do shadcn — funcional, mas exatamente o
"parece template" que a tese deste documento existe para evitar.

### Escala

Ritmo modular, razão ≈1,25. Nomeada (refinada com o Stitch, ver nota no fim do documento) e, ponto
importante, **verificada contra a escala default do Tailwind antes de nomear** — não inventa
`rem` novo, só dá nome semântico ao que já existe:

| Estilo | Classe Tailwind | `px` | Peso | Família | Uso |
|---|---|---|---|---|---|
| `display-lg` | `text-5xl` | 48 | 700 | Space Grotesk | herói |
| `display-md` | `text-4xl` | 36¹ | 600 | Space Grotesk | H1 de página |
| `headline-sm` | `text-xl` | 20 | 500 | Space Grotesk | H2 de seção |
| `body-base` | `text-sm` | 14 | 400 | Inter | corpo |
| `body-sm` | `text-xs` | 12 | 400 | Inter | legenda secundária |
| `label-caps` | `text-xs uppercase tracking-wider` | 12² | 600 | Inter | rótulo de eixo/coluna, maiúsculo |
| `data-lg` | `text-2xl`, `.tabular` | 24 | 500 | JetBrains Mono | número em destaque (stat) |
| `data-md` | `text-sm`, `.tabular` | 14 | 400 | JetBrains Mono | tabela, coordenada |

¹ 32px seria o valor exato; 36px (`text-4xl`) é o mais próximo na escala do Tailwind — diferença
imperceptível, não vale abrir um tamanho customizado por 4px.
² idem, 11px → 12px.

`tracking-wider` do Tailwind é `0.05em` — o mesmo valor que o `label-caps` pede.

## Escala e ritmo de espaçamento

Grade de 4px do Tailwind, sem escala própria — `unit=4px`, `container-margin=24px` (`px-6`),
`gutter=16px` (`gap-4`), `component-padding-x=12px` (`px-3`), `component-padding-y=8px` (`py-2`).
Densidade por contexto, não por página:

- **Denso** (tabela de Launches, ficha de operador): `gap-2`/`gap-3`, linhas compactas.
- **Respirado** (hero, blocos da home): `gap-6`/`gap-8`.

### Raio

Escala explícita de 5 degraus, não mais derivada por `calc()` de um único valor — mais precisa
para diferenciar chip de card de modal:

| Token | `px` | Uso |
|---|---|---|
| `--radius-sm` | 2 | chip de status, tag pequena — quase quadrado, "etiqueta impressa" |
| `--radius` (default) | 4 | input |
| `--radius-md` | 6 | botão, card — o raio "padrão" do produto |
| `--radius-lg` | 8 | painel maior |
| `--radius-xl` | 12 | modal, popover |
| `rounded-full` | pill | badge circular, avatar — utility nativa do Tailwind, sem token próprio |

Canto mais reto que o default do shadcn (`0,625rem`/10px) de propósito — lê como instrumento, não
como app de consumo.

## Elevação — borda, nunca sombra

Profundidade vem de **camada tonal + borda estrutural**, nunca `box-shadow`. Sombra sugere luz e
superfície física; este produto é plano por design, e sombra decorativa contradiz a tese de "cor
é dado, nunca decoração" — sombra também não é dado, é enfeite.

| Nível | Fundo | Borda | Uso |
|---|---|---|---|
| 0 — base | `--background` | — | tela |
| 1 — painel | `--background` (ou `--muted` se precisar separar de verdade) | `--border` (10% opacidade) | card, seção |
| 2 — sobreposição | `--muted` | `--border-strong` (20% opacidade) | modal, popover, menu |

`--border-strong` é novo, só para o nível 2 — o resto do produto usa `--border` normal.

## Grid e layout

Piso **360px** (`docs/06-frontend.md`), verificado em toda rota, não só a home.

| Breakpoint | Container | Colunas |
|---|---|---|
| 360–767 | fluido, `px-4` | 1 — tabela vira lista de cards |
| 768–1023 | `max-w-3xl`–`5xl` | 2 onde couber |
| ≥1024 | `max-w-6xl` (já em uso no shell) | layout cheio |

## Tratamento de gráfico

Dentro das regras normativas de `docs/06-frontend.md` ("Honestidade de dataviz"), concreto:

- **Eixo**: `stroke: var(--border)`, `1px`. Rótulo em `muted-foreground`, `text-xs`,
  `JetBrains Mono` quando o valor é número.
- **Grade**: linhas horizontais só, `var(--border)` a 50% de opacidade — nunca grade vertical
  (compete com a barra/linha de dado).
- **Ano parcial** (`BR-12`): barra em traço tracejado (`stroke-dasharray`), rótulo "projetado"
  sempre visível ao lado, nunca só na legenda.
- **Fatia desconhecida** (`BR-11`): preenchimento em `status-unknown` com hachura diagonal sutil
  (`pattern` SVG), não sólido — reforça visualmente "isto é ausência, não uma categoria".
- **Legenda**: sempre por extenso ao lado do dado (não um quadrado de cor isolado) — cor sozinha
  nunca é a única pista.

## Mapa (Fase 8)

`design.md` não tinha seção própria para o Launch Map quando a Fase 8 começou — o que segue é a
extensão da tese de monocromia (`Paleta`, acima) ao mapa, decidida na implementação por não haver
resultado real por pad (sucesso/falha é atributo do lançamento, não do sítio): sem cor nova,
mesmos tokens do resto do produto.

- **Terra**: `fill: var(--muted)`, contorno `var(--border)` a `0.5px` — mesma dupla tonal usada em
  painel/card (nível 1 de elevação), não uma cor de mapa importada de fora do sistema.
- **Oceano**: fundo do `<svg>` é `var(--muted)` a baixa opacidade sobre `--background` — nunca uma
  segunda cor sólida disputando com a terra.
- **Marcador de pad**: círculo sólido em `--muted-foreground` (não é um resultado, é um lugar — cor
  de resultado aqui mentiria). Hover e seleção são **escala de cinza**, nunca matiz: preenchimento
  vira `--foreground` e o raio cresce (3.5px → 5.5px) — a mesma disciplina de "hover é opacidade,
  nunca cor" que já vale para botão.
- **Foco de teclado**: `outline: var(--foreground)`, `2px`, deslocado — ADR 0004 promete "cada pad
  focável por teclado"; o anel de foco é a prova visual disso, no mesmo padrão `focus-visible` já
  usado em input e link do produto.
- **Sem clustering, sem pan/zoom** (ADR 0004) — 250 pontos num mapa-múndi projetado com `d3-geo`
  (`geoNaturalEarth1`) cabem sem sobreposição séria; se isso mudar, o ADR tem o gatilho de revisão.

## Estados — tratamento visual

Os cinco estados obrigatórios (`docs/06`), já implementados em `components/states/` e
`components/data-health/`:

| Estado | Tratamento |
|---|---|
| Loading | `Skeleton` (shadcn), mesma altura do conteúdo final — nunca salto de layout |
| Vazio | Ícone outline + `muted-foreground`, nunca alarmante |
| Erro | `role="alert"`, ícone, texto de i18n — nunca a mensagem crua da API |
| Dado velho | `Alert` — `default` para `stale`, `destructive` para `critical`. Cor de destructive é a
  única "cor de UI" fora da escala de status, porque ali ela também é dado (frescor), não marca |
| Dado ausente | `BR-11` — nunca um valor, sempre o texto/estado explícito (`Not enough flights`) |

## Padrões de componente

Referência rápida para os componentes recorrentes — todos sobre a base do shadcn/ui, não
recriados do zero:

| Componente | Regra |
|---|---|
| **Botão primário** | fundo `--primary`, texto `--primary-foreground`. **Hover é opacidade (~80%), nunca cor** — a mesma disciplina de "cor é dado" se aplica ao próprio botão |
| **Botão ghost** | borda `--border`, texto `--foreground`, sem fundo |
| **Botão de ação terminal** | (`ABORT`, ações destrutivas raras) — único caso em que um botão pode usar `--status-failure` como fundo. Exceção deliberada, não padrão |
| **Card de dado** | borda de 1px (nível 1 de elevação), cabeçalho com `label-caps` + um id/timestamp em `data-md` alinhado à direita |
| **Indicador de status** | pip circular de 8px na cor do estado, **nunca sozinho** — sempre com o rótulo por extenso ao lado (regra de honestidade de dataviz, `docs/06`) |
| **Input** | fundo `--background`, borda `--border`; foco troca a borda para `--foreground`, nunca introduz cor. Texto em `data-md` (JetBrains Mono) — o campo também é "dado" |
| **Tabela** | divisor horizontal de 1px, **sem zebra** (linha alternada colorida quebraria "cor é dado") — hover é 5% de branco/preto sobre `--foreground`, não uma cor nova |

## Tema claro e escuro

Os dois completos desde a Fase 6.0 (`next-themes`, tokens `@theme inline` para os dois). A escala
de status inverte `L` entre os temas — mais escura no claro, mais clara no escuro — para manter
≥ 4,5:1 contra o respectivo fundo nos dois sentidos. Valores e medição na seção "Paleta" acima.

## Nota — refinamento via Google Stitch (2026-08-27)

Este prompt (`stitch-prompt-home.md`) foi rodado no Stitch para gerar uma segunda opinião sobre o
sistema. O retorno ("Telemetry Prime") confirmou a tese inteira — monocromia + cor só como sinal,
os mesmos três papéis de fonte, canto reto — e trouxe três refinamentos concretos incorporados
acima: a escala tipográfica nomeada, o raio em 5 degraus, e a regra de elevação por borda (sem
sombra).

**O que o Stitch NÃO especificou, e por isso não mudou nada aqui:** hex das quatro cores de
status (só descreveu em prosa — os valores desta doc continuam sendo os medidos por contraste
real, não os dele) e tema claro (o retorno foi só escuro; o claro seguiu a mesma lógica de
inversão já documentada).

**O que foi conscientemente recusado:** a nomenclatura de token estilo Material Design 3
(`surface-container-low`, `on-primary-container`...) do retorno do Stitch. Os componentes deste
projeto vêm do shadcn/ui e consomem tokens com outro contrato (`background`/`card`/`muted`/
`border`...) — trocar a nomenclatura quebraria toda regeneração futura (`npx shadcn add`) e todo
componente já gerado. O valor do Stitch aqui foi validar a direção e refinar escala/raio/elevação,
não ditar arquitetura de token.

## Pendente de decisão do dono

- **Logo/wordmark.** Hoje é só o texto "SpaceK" em `Space Grotesk`. Um símbolo é opcional, não
  bloqueia nada.
- **Se o âmbar de `partial_failure` está próximo demais do que seria um eventual destaque de
  "ao vivo"/`in_flight`.** Hoje `in_flight` (BR-09, degrau 0) não tem cor própria — é texto puro
  ("EM VOO AGORA"). Se isso mudar, não pode reusar o âmbar de `partial_failure`.
