# ADR 0004 — Mapa SVG projetado no app, sem tiles externos

**Status:** aceito · 2026-08-18

## Contexto

O Launch Map é a feature de maior retorno visual por esforço do projeto: `pad.latitude` e
`pad.longitude` vêm numéricos e presentes na LL2, e há **250 pads** no total — poucos pontos, sem
necessidade de clustering.

O projeto serve headers de CSP restritos, com `connect-src 'self'`.

## Decisão

Mapa **SVG projetado no próprio app**: `world-atlas` (TopoJSON pré-construído do Natural Earth, que
vem dentro do pacote npm) + `d3-geo` para a projeção + `topojson-client`.

## Consequências

**Positivas**

- **Zero request externo, zero API key, zero provedor para cair.** A geometria é um asset do bundle.
- Compatível com o CSP restrito sem afrouxar `connect-src` nem `img-src`.
- Estilo do mapa é CSS — integra com o `design.md` em vez de brigar com o estilo de um provedor de
  tiles.
- Sem custo, sem cadastro, sem limite de uso.
- 250 pontos em SVG é leve e acessível: cada pad pode ser um elemento focável por teclado, o que um
  canvas de tiles não dá de graça.

**Negativas**

- Pan e zoom são **nossa responsabilidade** se forem necessários. Com 250 pontos num mapa-múndi,
  provavelmente não são — mas se forem, é código nosso.
- Sem relevo, sem satélite, sem nome de cidade. O mapa é esquemático.
- O TopoJSON do Natural Earth adiciona peso ao bundle. Mitigável com a resolução de 110m, suficiente
  para um mapa-múndi.

## Alternativas recusadas

**MapLibre GL + tiles (Carto, OSM).** Daria pan/zoom fluido de verdade. Custa: afrouxar o CSP,
depender de um provedor de tiles de terceiro, e aceitar que o mapa quebra quando o provedor cai ou
muda os termos. Para 250 pontos estáticos num mapa-múndi, é infraestrutura desproporcional.

**Globo 3D (`react-globe.gl` / three.js).** Visualmente o mais impressionante da lista. Recusado
por bundle grande, dificuldade real no mobile, acessibilidade ruim, e por roubar o foco do
projeto — que é análise de dado, não visualização 3D.

**Imagem estática de mapa com pontos por CSS absoluto.** Quebra em qualquer breakpoint e não
projeta coordenada corretamente.

## Gatilho de revisão

Se o produto passar a precisar de zoom até o nível de pad individual com contexto geográfico real
(pista, edifício), tiles voltam à mesa. Não está no escopo.
