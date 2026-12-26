# Ordem Secreta

> Prefixo: ORD · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Reaproveita sessão e jogadores (RF-01), histórico (RF-09) e ordenação por alça (TOP-03.1).

## Resumo do jogo

Cada pessoa recebe um número secreto e dá uma dica falada na escala escolhida pelo grupo. O grupo monta a ordem do menor para o maior e pode trocar dois nomes ainda ocultos uma vez depois de começar a revelação. A rodada termina com uma vitória ou derrota do grupo.

## Requisitos

### ORD-01 — Preparar a rodada

- ORD-01.1 O jogo começa em **Partida offline** com 3 a 100 jogadores da sessão. Os participantes e seus nomes ficam fixos até o fim da rodada. Uma sessão pode ter uma rodada de Ordem Secreta em andamento (RF-01.3).
- ORD-01.2 **Tema** é um texto livre de até 80 caracteres que indica o que comparar e a escala. Tocar num exemplo preenche o campo. Cada jogador recebe um número diferente, sorteado de 1 a 100.

### ORD-02 — Distribuir no passa e repassa

- ORD-02.1 O aparelho mostra de quem é a vez. Segurar o cartão mostra apenas o número dessa pessoa. Ao soltar, sair da tela ou minimizar o app, o número fica coberto. O leitor de tela pode alternar a revelação com toque duplo.
- ORD-02.2 Depois de ver seu número, a pessoa desliza para passar o celular. A última pessoa desliza para abrir a ordenação. As dicas são faladas e devem indicar a posição na escala sem dizer o número.

### ORD-03 — Ordenar e revelar

- ORD-03.1 O grupo monta a ordem proposta do menor para o maior, arrastando pela alça ou usando as setas do teclado ou as ações do leitor de tela. A lista rola ao manter a alça perto de uma borda. Confirmar a ordem abre a revelação.
- ORD-03.2 O grupo revela um número por vez, e a lista rola se for preciso mostrar o número revelado. Depois da primeira revelação, o grupo pode escolher dois nomes ainda ocultos e trocar suas posições uma vez. O último número também aparece no início da tela de resultado.

### ORD-04 — Resultado, retomada e encerramento

- ORD-04.1 O grupo vence se todos os números da ordem final estiverem em sequência estritamente crescente. Cada rodada concluída gera uma linha no histórico da sessão (RF-09), com data, tema, participantes e resultado coletivo. O registro fica exclusivamente no histórico.
- ORD-04.2 **Continuar Ordem Secreta** volta à etapa salva, com os mesmos números e todo segredo ainda coberto (RF-01.6). Encerrar no cabeçalho pede confirmação. Apenas rodadas concluídas entram no histórico.
- ORD-04.3 **Jogar de novo** mantém o tema, usa os jogadores atuais da sessão e sorteia novos números. **Voltar ao menu** retorna à sessão.

## Fluxo de telas

```text
[Aba Jogar] → [Partida offline · Ordem Secreta · Tema] → [Passe o celular]
  → [Ordenar nomes] → [Revelar números e, se quiser, trocar dois nomes ocultos]
  → [Resultado do grupo] → Jogar de novo / Voltar ao menu
```

## Regras confirmadas

- 2026-12-24 (Yuiti). O nome no app é **Ordem Secreta**. A [issue #298](https://github.com/YuitiOnoue/game-server/issues/298) registra a referência original.

## Itens em aberto

- [Modo online pela sala](https://github.com/YuitiOnoue/game-server/issues/334).
