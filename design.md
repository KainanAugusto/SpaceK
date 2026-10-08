# Design

> Direção atualizada em 2026-10-08 por solicitação do dono: produto visualmente marcante,
> responsivo e coerente com o portfólio, preservando a honestidade das métricas.

## Direção

Space Intelligence com identidade espacial: fundo navy, superfícies em camadas, mint para
ações e cyan para navegação visual. Órbitas discretas na introdução criam identidade sem
animações contínuas ou dependência de imagens externas decorativas.

As cores de marca não significam sucesso ou falha. Resultados usam a escala de domínio
separada, acompanhada de texto, contagem e unidade. Nenhuma mudança visual altera uma fórmula.

## Paleta

| Token | Claro | Escuro | Papel |
|---|---|---|---|
| background | #f4f8fb | #071320 | base |
| foreground | #15283e | #edf6fc | texto |
| card | #ffffff | #0e2032 | painel |
| muted | #e5edf4 | #183149 | controle e trilha de gráfico |
| muted-foreground | #52677c | #a4b9cc | texto secundário |
| primary | #0a766b | #7aead3 | ação, foco e destaque |
| primary-foreground | #ffffff | #082721 | texto sobre ação |
| brand-cyan | #176e95 | #86d9ff | apoio e marcador de sítio |
| border | #d2dfe9 | #234057 | separação |
| secondary | #e5f2f0 | #143c3a | seleção |
| secondary-foreground | #17544f | #b3f5e6 | texto selecionado |

Tema escuro padrão; tema claro completo em next-themes. Primary e muted-foreground têm
contraste AA contra a base em ambos. Gradientes de título usam cores de texto legíveis.

Estado de resultado permanece em OKLCH, aplicado uniformemente em texto, pip e gráfico:

| Token | Claro | Escuro |
|---|---|---|
| success | oklch(0.50 0.15 152) | oklch(0.70 0.15 152) |
| partial | oklch(0.45 0.14 75) | oklch(0.80 0.15 75) |
| failure | oklch(0.52 0.20 25) | oklch(0.68 0.20 25) |
| pending | oklch(0.45 0.05 250) | oklch(0.70 0.04 250) |
| unknown | oklch(0.55 0.01 250) | oklch(0.55 0.01 250) |

## Tipografia e geometria

Space Grotesk para títulos; Inter para corpo; JetBrains Mono com tabular-nums para números.
Fontes self-hosted via next/font. H1 usa 36–60 px conforme viewport, sempre com quebra natural.
Corpo 14 px, legenda 12 px. Nada depende de texto em imagem.

Grade de 4 px e utilities Tailwind v4. Raio: chip 4 px, input 8 px, card/botão 12 px,
painel 16 px e introdução 20 px. Superfícies com borda e camada tonal; órbitas decorativas
têm opacidade baixa e pointer-events:none.

## Superfícies

- Introdução: título amplo com gradiente legível, recorte da base e quatro cartões de exploração.
- Próximo lançamento: imagem licenciada com overlay, data na precisão real, rótulo e facts.
- Estatísticas: tiles separados com contagens, resultado por texto e cor consistente.
- Gráficos: eixo zero e amostra visíveis; categorias em mint, resultados em sua escala própria.
- Mapa: SVG D3 sem tiles nem API key; cyan nos sítios e mint na seleção; lista nativa no celular.
- Catálogo: filtros na URL, feedback durante navegação, tabela rolável e cartões no celular.
- Fichas: seções em camadas e aritmética auditável, sem inventar informação ausente.

## Interação, responsividade e movimento

Navegação compacta no celular, áreas de toque de pelo menos 40 px e foco visível.
Grid passa de uma/duas colunas para quatro sem largura fixa. Nenhum painel exige largura maior
que o viewport; tabela pode rolar dentro do contêiner quando necessário.

Hover de cartão move 3 px e destaca borda; gráfico responde por foco, hover e toque.
Reveal/parallax seguem ADR 0013: CSS nativo com fallback legível e prefers-reduced-motion.
Não há animação contínua ornamental nem biblioteca adicional de movimento.

## Estados de dados

Loading mantém dimensões; vazio nomeia filtros e oferece limpar; erro oferece tentar novamente.
Dado ausente é null e nunca zero (BR-11). Fonte não-live permanece identificada por SourceNotice.
Amostra e data exata UTC ficam visíveis; frescor, contrato e orçamento são estados operacionais
em /meta/sync. Não há banner de atraso na interface pública.
