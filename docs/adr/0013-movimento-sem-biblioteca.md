# ADR 0013 — Sistema de movimento sem biblioteca

**Status:** aceito · 2026-08-27

## Contexto

O dono do projeto pediu scroll progress, parallax sutil, pin e reveal on enter — nomeando
explicitamente GSAP/ScrollTrigger, shadcn, pin animation, parallax, horizontal scroll, scroll
progress e scroll-linked animation como referências a avaliar.

Pesquisa dedicada (ago/2026) fechou os fatos que decidem a arquitetura:

- **CSS scroll-driven animations nativas** (`animation-timeline: scroll()`/`view()`) têm suporte
  em Chrome/Edge 115+ (jul/2023) e Safari 26+ (set/2025). **Firefox stable não suporta** — está
  atrás de flag, é prioridade nomeada do Interop 2026, sem previsão de chegar a stable no ciclo
  corrente. Não é Baseline.
- **GSAP + ScrollTrigger** ficou gratuito para uso comercial em abr/2025 (Webflow adquiriu a
  GreenSock em out/2024). Núcleo + ScrollTrigger somam **~40–48 KB gzip**. Integração hoje é via
  `@gsap/react` (`useGSAP`), Client Component obrigatório.
- **Motion** (ex-Framer Motion, pacote hoje é `motion`) já roda sobre `ScrollTimeline` nativa
  quando disponível, com fallback em JS só onde falta suporte (hoje, Firefox). Mais idiomático em
  React que GSAP, mas sem primitivo dedicado de pin.

## Decisão

**Nenhuma biblioteca de animação.** CSS scroll-driven nativo para `Reveal`, `Parallax` e
`ScrollProgress`; `position: sticky` (suportado em todo lugar, sem relação com
`animation-timeline`) para `Pin`; um hook de ~30 linhas (`useActiveStep`, `IntersectionObserver`)
para saber qual afirmação está ativa no scrollytelling do Analytics.

Todo efeito nasce atrás de um guard duplo: `@supports (animation-timeline: …)` **e**
`@media (prefers-reduced-motion: no-preference)`. Fora do guard, o elemento renderiza no estado
final estático — nunca `opacity: 0` como fallback.

Escopo deliberadamente pequeno: Home (hero com parallax) e Analytics (scrollytelling pinado),
per decisão explícita do dono. Sem timeline horizontal de décadas, sem smooth-scroll global.

## Consequências

**Positivas**

- **Zero dependência de animação.** Não é economia de bundle — é não ter dois paradigmas de
  animação (CSS nativo + biblioteca imperativa) convivendo no mesmo produto, que é exatamente o
  tipo de duplicação que `CLAUDE.md` pede para evitar.
- `Reveal`, `Parallax` e `ScrollProgress` são Server Components — zero JS enviado ao cliente só
  para animar. Só `Pin`+`useActiveStep` precisa de client boundary, e é JS mínimo
  (`IntersectionObserver`, sem lib).
- O guard duplo resolve acessibilidade e suporte de navegador na MESMA regra CSS, de graça — não
  é uma camada de acessibilidade em cima da animação, é a mesma condição.
- Degradação previsível: Firefox stable e qualquer usuário com `prefers-reduced-motion` veem
  exatamente o mesmo resultado — o conteúdo final, sem movimento. Um caminho, não dois.

**Negativas**

- **Pin robusto contra resize/scrollbar** é o ponto historicamente mais forte do GSAP
  ScrollTrigger; `position: sticky` cobre o caso simples (uma seção, um pai com altura maior) mas
  é mais frágil em layouts compostos. Aceito porque o escopo (só o scrollytelling do Analytics) é
  exatamente esse caso simples.
- Curva de suporte real hoje é Chrome/Edge/Safari, não "todo navegador" — a experiência em
  Firefox é deliberadamente **sem** movimento, não uma versão degradada da mesma animação.
- Se o produto crescer para movimento mais complexo (coreografia entre múltiplos elementos,
  stagger condicional), CSS puro fica verboso. Não é o caso hoje.

## Alternativas recusadas

**GSAP + ScrollTrigger.** Tecnicamente superior especificamente em pin/horizontal-scroll robusto,
e hoje gratuito para este uso — mas introduz um segundo paradigma de animação rodando ao lado do
CSS nativo que os outros três primitivos já usam. Duplicação de ferramenta para o mesmo problema.

**Motion.** Mais idiomático em React que GSAP e já usa `ScrollTimeline` nativa por baixo — mas
ainda é uma dependência de runtime, e sem primitivo de pin dedicado, o ganho sobre CSS puro +
`sticky` é pequeno o bastante para não justificar o peso.

**Smooth-scroll (Lenis/ScrollSmoother).** Nem cogitado a sério: scroll-jacking é o risco de
acessibilidade nomeado pela própria pesquisa (WCAG 2.3.3), e o produto não pede sensação de
inércia — pede clareza.

## Gatilho de revisão

**Firefox atingir suporte stable de `animation-timeline`** — nesse ponto o guard `@supports` já
resolve sozinho, sem mudança de código, mas vale registrar quando a cobertura real deixar de ser
"a maioria dos navegadores" e virar "todos".

**Um componente futuro genuinamente precisar de coreografia complexa** (múltiplos elementos
dependentes, stagger condicional por breakpoint) — aí a exceção pontual é trocar **aquele
componente isolado** para uma biblioteca, não adotar uma stack nova para o produto inteiro.
