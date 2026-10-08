# ADR 0008 — Sem autenticação e sem tabela de usuário no MVP

**Status:** aceito · 2026-08-18

## Contexto

Um painel de acompanhamento sugere naturalmente features de conta: favoritar lançamentos, receber
notificação de decolagem, salvar filtros, comparar operadores escolhidos.

## Decisão

**Sem login, sem tabela de usuário, sem sessão, sem cookie de identidade.** Todo o estado de
navegação — filtros, ordenação, página, locale — vive na **URL**.

## Consequências

**Positivas**

- Elimina de uma vez: hash de senha, fluxo de recuperação, verificação de e-mail, sessão, CSRF,
  rate limit por conta, LGPD, política de privacidade, exclusão de conta.
- **A API fica inteiramente cacheável.** Sem auth e sem locale no contrato, o `Cache-Control` é
  público e o ETag é exato (`04-api.md`). Isso não seria verdade com resposta por usuário.
- Estado na URL é **melhor produto**: um recorte de analytics vira um link compartilhável, e o botão
  voltar funciona.
- Zero dado pessoal armazenado — nada a vazar.

**Negativas**

- Sem favorito, sem notificação, sem preferência persistida.
- Comparação entre operadores é feita por parâmetro de URL, não por seleção salva.
- Se um dia houver login, a decisão de cache precisa ser revisitada por inteiro.

## Alternativas recusadas

**Autenticação anônima com `localStorage` para favoritos.** Daria a feature sem backend de conta.
Recusado porque favorito sem notificação tem pouco valor, e notificação exige e-mail — que exige
conta de verdade. Meia feature.

**Login social (OAuth) por ser "fácil".** Não é o custo do login que é o problema: é tudo que vem
depois dele — dado por usuário, resposta não-cacheável, e uma superfície de produto que o MVP não
precisa.

## Gatilho de revisão

Se surgir uma feature que **exige** identidade e sobrevive ao filtro das quatro perguntas de
`00-produto.md`. Notificação de lançamento é a candidata óbvia, e está fora do escopo declarado.
