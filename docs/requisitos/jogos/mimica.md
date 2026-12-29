# Mímica

> Prefixo: MIM · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-02 (times), RF-03 (turnos), RF-05 (placar), RF-08 (dicionário), RF-11 (desfazer), RF-14 (modo online)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo do jogo

Em times, cada um no próprio celular. Na vez de cada time, um jogador faz a mímica de uma palavra, sem falar, e os colegas tentam adivinhar até o tempo acabar. Cada acerto vale 1 ponto. Também dá para jogar sem times (MIM-06).

- Existe só na Partida online (RF-10.14). Na Partida offline, a Mímica é o preset de placar do RF-10.6.
- As vezes, a conferência e a sala funcionam como na [Palavra proibida](palavra-proibida.md). Este arquivo traz só o que é da Mímica.

## Requisitos

### MIM-01 — Começar o jogo
- MIM-01.1 Pede 4 ou mais jogadores, ou 3 no "Sem times" (MIM-06.1; RF-10.13), e os times do último sorteio, como no PRO-01.1. O resultado do sorteio oferece "Voltar para Mímica".
- MIM-01.2 **Palavras do dicionário:** a categoria **"Ações para mímica"** já vem escolhida. Valem todas as palavras, com ou sem proibidas, e as proibidas nunca aparecem.
- MIM-01.3 **"Escritas pelo grupo":** como no PRO-01.7 e no PRO-01.8, mas cada um escreve só as palavras, sem proibidas.
- MIM-01.4 **"Palavras por vez":** **"Várias"** (padrão), em que o acerto traz a próxima palavra até o tempo acabar, ou **"Uma só"**, em que o acerto encerra a vez. Pular traz outra palavra nas duas.
- MIM-01.5 **"Fim da partida":** **"Por rodadas"** (padrão), de 1 a 20, com 3 de início, ou **"Por pontos"**, de 1 a 50, com 10 de início. Por pontos, a partida acaba no fim da rodada em que um time chega à meta, para todos jogarem o mesmo número de vezes; ganha quem tiver mais pontos.
- MIM-01.6 "Tempo por vez", a configuração que volta na próxima partida e "Continuar Mímica" seguem PRO-01.3, PRO-01.5 e PRO-01.6. Cada um dos dois jogos guarda a própria configuração.

### MIM-02 — A vez
- MIM-02.1 **Quem faz a mímica** toca em "Começar" no próprio aparelho e **segura "Segure para ver a palavra"**. A palavra fica escondida o resto do tempo, para o time não ler enquanto a pessoa gesticula. "Acertou", "Pular" e "Pausar" ficam sempre à vista.
- MIM-02.2 **Os outros times** também veem a palavra só enquanto seguram e não têm botão de jogada.
- MIM-02.3 **O time de quem faz a mímica** vê o tempo, os acertos da vez e o placar. O aparelho deles nunca recebe a palavra durante a vez (RF-14.8).
- MIM-02.4 Falar ou fazer som não tem botão nem tira ponto: o grupo tira o acerto na conferência.

### MIM-03 — Conferir a vez
- MIM-03.1 Como no PRO-04, no celular do host, com as opções "Acertou" e "Pulou". Com "Uma só", a vez que parou no acerto aparece como "Acertou!".

### MIM-04 — Fim da partida
- MIM-04.1 A colocação final, "Encerrar", "Desfazer" e a saída de jogador seguem o PRO-05. "Jogar de novo" volta para a configuração na Partida online.
- MIM-04.2 **O mesmo nome do preset:** as partidas do jogo e as do preset Mímica contam juntas no ranking (RF-02.3) e no histórico (RF-09). Como só existe uma partida em andamento por nome (RF-01.3), com a do preset aberta o jogo oferece continuá-la, e vice-versa.

### MIM-05 — Sala
- MIM-05.1 O host ausente, quem está sem aparelho ou caiu, a escrita das palavras e a preferência entre os jogos da sala seguem PRO-06.5 a PRO-06.8, e os nomes têm cor como no PRO-06.9. As opções do PRO-01.9 não existem na Mímica: o aviso de tempo esgotado sempre toca e vibra. No celular do host, a palavra também só aparece ao segurar.
- MIM-05.2 A Mímica e a Palavra proibida não dividem a sala: com uma em andamento, a Partida online oferece continuá-la antes de começar a outra.

### MIM-06 — Sem times
Cada um joga por si: um faz a mímica, e todos os outros adivinham. O jogo segue o PRO-07 (configuração, "Quem acertou?", conferência, palavras do grupo, fim e saída de jogador), com estas diferenças:

- MIM-06.1 **"Times"**, na configuração, tem "Com times" e "Sem times", como no PRO-07.1. "Palavras por vez" e "Fim da partida" continuam valendo. Em cada rodada, todos fazem a mímica uma vez.
- MIM-06.2 **Só quem faz a mímica** recebe a palavra durante a vez, e ela só aparece ao segurar (MIM-02.1).
- MIM-06.3 **Pontos:** cada acerto dá 1 ponto a quem acertou e 1 a quem fez a mímica. Com "Uma só", o toque no nome de quem acertou encerra a vez. Por pontos, a partida acaba no fim da rodada em que alguém chega à meta, somando os pontos de quem fez a mímica e de quem adivinhou.

## Fluxo de telas

```
[Menu principal] ──► "Partida online" ──► "Mímica": configurar times, palavras, tempo e fim da partida
   ├─ "Sortear times" ──► [Configurar sorteio] ──► [Resultado dos times] ──► "Voltar para Mímica"
   ├─ "Sem times" ──► todos os da sessão jogam, sem sorteio ──► "Acertou" abre "Quem acertou?"
   ├─ "Escrever palavras" ──► cada um no próprio aparelho ──► começa o jogo
   └─ "Começar Mímica" ──► "Começar" no aparelho de quem faz a mímica ──► [Vez] "Acertou" / "Pular"
        ──► tempo esgotado, ou o acerto com "Uma só" ──► [Conferir] ──► "Confirmar e passar a vez"
        ──► última vez ──► [Colocação final] ──► "Jogar de novo" / "Voltar ao menu"
```

## Regras confirmadas

2026-12-24 (Yuiti, #389):

- "Palavras por vez" e "Fim da partida" são opções antes de começar (MIM-01.4, MIM-01.5).
- Só quem faz a mímica marca "Acertou", e o host corrige no fim da vez (MIM-02.1, MIM-03.1).
- Os outros times veem a palavra só segurando (MIM-02.2).
- Falar ou fazer som não tem botão nem tira ponto (MIM-02.4).
- O jogo fica só na Partida online, e o preset Mímica continua como está na offline (MIM-04.2).
- A categoria "Ações para mímica" tem 100 palavras na lista inicial (RF-08.4).

2026-12-25 (Yuiti, #393):

- A Mímica online também pode ser sem times, a partir de 3 jogadores e com 1 rodada de início (MIM-06.1).
- Quem acertou e quem fez a mímica ganham 1 ponto cada. Quem fez a mímica diz quem acertou, com o tempo correndo, e o host corrige no fim da vez (MIM-06.3).
- Ninguém faz a mímica da palavra que escreveu, e a tela avisa quem escreveu para não responder (PRO-07.5).

## Itens em aberto

1. Confirmar com o Yuiti que, por pontos, a partida espera o fim da rodada (MIM-01.5).
