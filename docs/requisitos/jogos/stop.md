# Stop

> Prefixo: STP · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-04 (timer), RF-05 (placar), RF-06.14 (letra), RF-11 (desfazer)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo do jogo

Também chamado de Adedonha. O app sorteia uma letra, e cada jogador escreve no papel uma palavra por categoria que comece com ela. Quem termina primeiro grita "Stop!", todos param e o grupo confere as respostas. Ganha quem tem mais pontos no fim das rodadas.

- As respostas ficam **no papel**: o app cuida da letra, do tempo, da conferência e do placar, com um celular só e **100% offline** (RNF-01).
- É uma partida da sessão, por jogador e sem turno (RF-03.8): só uma em andamento (RF-01.3), e entra no histórico (RF-09), no resumo e no ranking (RF-02.3) com o nome "Stop".
- Começa pela Partida offline (RF-10.14) e roda numa tela própria (template T4 do [guia de interface](../../interface.md)).

## Requisitos

### STP-01 — Começar o jogo
- STP-01.1 O **"Stop"** fica na Partida offline (RF-10.14) e pede 2 ou mais jogadores (RF-10.13). Jogam todos os da sessão.
- STP-01.2 **"Categorias"**: Nome, Animal, Comida, Objeto, Cor e Lugar vêm marcadas; Profissão, Marca, Filme ou série e Parte do corpo são sugestões. O grupo pode digitar outras em "Adicionar categoria", sem repetir. De 1 a 12 por partida.
- STP-01.3 **"Tempo da rodada"**: sem timer, 1 min, 2 min (padrão) ou 3 min. **"Rodadas"**: "Número fixo", de 1 a 20 (padrão 5), ou "Sem limite" (STP-01.7).
- STP-01.4 As letras difíceis (K, Q, W, X, Y e Z) ficam de fora, a não ser com a opção "Incluir letras difíceis".
- STP-01.5 A configuração do último Stop da sessão volta preenchida na próxima partida.
- STP-01.6 Com uma partida em andamento, a aba Jogar e a Partida offline mostram **"Continuar Stop"**, que volta para ela.
- STP-01.7 Com as rodadas **"Sem limite"**, fechar uma rodada mostra o placar e pergunta **"Mais uma rodada?"**. "Mais uma rodada" já sorteia a letra seguinte, e "Encerrar e ver o resultado" termina a partida pelo placar.

### STP-02 — Letra e escrita
- STP-02.1 **"Sortear letra"** mostra a letra em tamanho grande, com as categorias, e já começa o tempo. A letra não se repete na partida até todas saírem.
- STP-02.2 Quando o tempo acaba, o celular vibra e toca. A rodada não fecha sozinha.
- STP-02.3 **"Sortear outra letra"** troca a letra e recomeça o tempo.
- STP-02.4 Ao sair da tela ou minimizar o app, o tempo para e fica guardado. Na volta, "Retomar" continua.
- STP-02.5 "Stop!" é o botão de maior destaque. Os do timer (RF-04.15) ficam em azul claro.

### STP-03 — Conferir as respostas
- STP-03.1 **"Stop!"** encerra a escrita e abre a conferência, uma categoria por vez.
- STP-03.2 Cada jogador recebe **10** (resposta única), **5** (repetida) ou **0** (vazia ou errada). Todos começam com 10, e o grupo muda só as exceções. A soma da rodada aparece ao lado do nome.
- STP-03.3 "Próxima categoria" e "Categoria anterior" navegam sem perder o que foi marcado.
- STP-03.4 Na última categoria, **"Fechar rodada"** soma os pontos de todos e fecha a rodada.

### STP-04 — Fim, desfazer e saída de jogador
- STP-04.1 Fechar a última rodada (ou encerrar no "Mais uma rodada?", STP-01.7) encerra a partida e mostra o vencedor (ou o empate) e a colocação final (RF-05.9). "Encerrar", ícone no topo, termina antes, pelo placar ou sem vencedor (RF-05.11).
- STP-04.2 **"Desfazer"** volta a última rodada fechada para a conferência, inclusive depois do fim. Desfazer o fim escolhido no "Mais uma rodada?" volta para a pergunta. Desfazer um "Encerrar" durante a escrita volta com a mesma letra e o tempo inteiro, parado. Sortear a letra seguinte apaga o desfazer. É um ícone no topo e pede confirmação (RF-11.3).
- STP-04.3 O estado fica salvo a cada passo (RF-01.6). Entradas e saídas seguem o RF-01.7; quem chega durante a conferência não pontua naquela rodada, a não ser que o grupo marque.

## Fluxo de telas

```
[Menu principal] ──► "Partida offline" ──► "Stop": configurar categorias, tempo, rodadas e letras ──► "Começar Stop"
   ──► [Rodada] placar ──► "Sortear letra" ──► [Letra] tempo, "Sortear outra letra" ──► "Stop!"
   ──► [Conferir] uma categoria por vez ──► "Fechar rodada" ──► [Rodada] seguinte
   ──► sem limite de rodadas: "Mais uma rodada?" ──► [Letra] seguinte ou [Colocação final]
   ──► última rodada ──► [Colocação final] ──► "Jogar de novo" / "Voltar ao menu"
```

## Regras confirmadas

- 2026-12-23 (Yuiti). O jogo segue a proposta da issue #129 com respostas no papel, pontos 10/5/0, categorias sugeridas e letras K, Q, W, X, Y e Z de fora por padrão.
- 2026-12-24 (Yuiti). "Stop!" continua com mais destaque que os botões do timer (STP-02.5).
- 2026-12-24 (Yuiti). O Stop pode começar sem número de rodadas: no fim de cada uma, o app pergunta se o grupo continua ou encerra (STP-01.7). Vale também para o Stop online, quando existir.

## Itens em aberto

1. Começar por preset, como o Impostor e a Fodinha.
2. Escrever as respostas no próprio celular, com a sala online (RF-14).
