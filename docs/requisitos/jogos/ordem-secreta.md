# Ordem Secreta

> Prefixo: ORD · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Reaproveita sessão e jogadores (RF-01), histórico (RF-09) e ordenação por alça (TOP-03.1).

## Resumo do jogo

Cada pessoa recebe um número secreto e dá uma dica falada na escala escolhida pelo grupo. O grupo monta a ordem do menor para o maior e, se a opção de troca estiver ligada, pode trocar dois nomes ainda ocultos uma vez depois de começar a revelação. A rodada termina com uma vitória ou derrota do grupo.

## Requisitos

### ORD-01 — Preparar a rodada

- ORD-01.1 O jogo começa com 3 a 100 jogadores da sessão. Os participantes e seus nomes ficam fixos até o fim da rodada. Uma sessão pode ter uma rodada de Ordem Secreta em andamento (RF-01.3).
- ORD-01.2 **Tema** é um texto livre de até 80 caracteres que indica o que comparar e a escala. Tocar num exemplo preenche o campo. Cada jogador recebe um número diferente, sorteado de 1 a 100. A opção **Permitir trocar dois nomes** fica abaixo do tema e começa desligada nas novas configurações, tanto offline quanto online. A escolha é guardada na rodada, inclusive na cópia de segurança; se estiver ausente, vale desligada.

### ORD-02 — Distribuir no passa e repassa

- ORD-02.1 O aparelho mostra de quem é a vez. Segurar o cartão mostra apenas o número dessa pessoa. Ao soltar, sair da tela ou minimizar o app, o número fica coberto. O leitor de tela pode alternar a revelação com toque duplo.
- ORD-02.2 Depois de ver seu número, a pessoa desliza para passar o celular. A última pessoa desliza para abrir a ordenação. As dicas são faladas e devem indicar a posição na escala sem dizer o número.

### ORD-03 — Ordenar e revelar

- ORD-03.1 O grupo monta a ordem proposta do menor para o maior, arrastando pela alça ou usando as setas do teclado ou as ações do leitor de tela. A lista rola ao manter a alça perto de uma borda. Confirmar a ordem abre a revelação.
- ORD-03.2 O grupo revela um número por vez, e a lista rola se for preciso mostrar o número revelado. Se a opção de troca estiver ligada (ORD-01.2), depois da primeira revelação o grupo pode escolher dois nomes ainda ocultos e trocar suas posições uma vez. Com a opção desligada, não há botão de troca. O último número também aparece no início da tela de resultado.

### ORD-04 — Resultado, retomada e encerramento

- ORD-04.1 O grupo vence se todos os números da ordem final estiverem em sequência estritamente crescente. Cada rodada concluída gera uma linha no histórico da sessão (RF-09), com data, tema, participantes e resultado coletivo. O registro fica exclusivamente no histórico.
- ORD-04.2 **Continuar Ordem Secreta** volta à etapa salva, com os mesmos números e todo segredo ainda coberto (RF-01.6). Encerrar no cabeçalho pede confirmação. Apenas rodadas concluídas entram no histórico.
- ORD-04.3 **Jogar de novo** mantém o tema e a opção de troca, usa os jogadores atuais da sessão e sorteia novos números. **Voltar ao menu** retorna à sessão.

### ORD-05 — Modo online

- ORD-05.1 Na **Partida online**, o host escolhe o tema e começa com a sala aberta e pelo menos um convidado conectado (RF-14.16). Quem entra com um nome novo depois do sorteio joga na rodada seguinte. A rodada em andamento ocupa a sala (FRA-01.4).
  - A opção **Ordem inicial aleatória** começa desligada. Ligada, sorteia a ordem inicial dos nomes que o host pode ajustar na ordenação (ORD-03.1). O jogo guarda a ordem ao retomar a rodada. **Jogar de novo** na mesma sala ainda exige um convidado conectado, mantém a opção e faz um novo sorteio se ela estiver ligada.
- ORD-05.2 Cada convidado segura o cartão para ver o próprio número, solta para cobrir e toca em **Já vi meu número**. O host vê o progresso e os nomes que faltam. Quem estiver sem aparelho conectado vê em um cartão privado e confirma no celular do host. A ordenação abre quando todos confirmarem.
- ORD-05.3 O host ordena, revela e pode fazer a troca de ORD-03.2 se a opção estiver ligada. Para os convidados, aparecem o tema, a ordem proposta, os números já revelados e o resultado enquanto o host está na tela dele. O convidado pode rever o próprio número em um cartão coberto até o resultado. O host que participa da rodada também pode rever apenas o próprio número já confirmado, enquanto aguarda as confirmações dos convidados, na ordenação e na revelação. O cartão segue ORD-02.1, não altera a rodada e some no resultado, no passa e repassa e se a sala fechar.
  - Na ordem proposta, na revelação e no resultado, os nomes no aparelho do convidado têm o marcador da cor do jogador na sessão (RF-01.15). Sem cor válida recebida, o marcador é neutro; o rótulo acessível e o sigilo dos números ocultos permanecem (RF-14.8).
- ORD-05.4 Ao reconectar, o convidado retoma com o número coberto. A confirmação guardada durante a queda só vale para o jogador e a rodada que a pediu, uma vez (RF-14.9, RF-14.13). Com a sala fechada, o host continua no passa e repassa com o mesmo sorteio, as confirmações e as revelações salvas (RF-14.10). O resultado coletivo vai para o histórico uma vez (ORD-04.1).

## Fluxo de telas

```text
[Aba Jogar] → [Partida offline · Ordem Secreta · Tema e opção de troca] → [Passe o celular]
  → [Ordenar nomes] → [Revelar números (troca se habilitada)]
  → [Resultado do grupo] → Jogar de novo / Voltar ao menu
[Aba Jogar] → [Partida online · Ordem Secreta · Tema, troca e ordem inicial] → [Distribuir e acompanhar as confirmações]
  → [Ordenar nomes] → [Revelar números (troca se habilitada)] → [Resultado do grupo]
[Convidado na sala] → [Número próprio e confirmação] → [Ordem proposta] → [Revelação e resultado]
```

## Regras confirmadas

- 2026-12-29 (Yuiti). Na sala online, o host pode rever seu próprio número já confirmado até o resultado, sem expor números de quem usa o celular compartilhado (ORD-05.3).
- 2026-12-24 (Yuiti). O nome no app é **Ordem Secreta**. A [issue #298](https://github.com/YuitiOnoue/game-server/issues/298) registra a referência original.
- 2026-12-29 (Yuiti). A troca de dois nomes é opcional, desligada por padrão nos dois modos, e a repetição mantém a escolha (ORD-01.2, ORD-03.2, ORD-04.3).
- 2026-12-29 (Yuiti). Os nomes na Ordem Secreta online têm o mesmo marcador de cor da sessão também no aparelho do convidado (ORD-05.3, RF-01.15).
