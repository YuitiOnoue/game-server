# Stop

> Prefixo: STP · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-04 (timer), RF-05 (placar), RF-06.14 (letra), RF-11 (desfazer)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo do jogo

Também chamado de Adedonha. O app sorteia uma letra, e cada jogador escreve no papel uma palavra por categoria que comece com ela. Quem termina primeiro grita "Stop!", todos param e o grupo confere as respostas. Ganha quem tem mais pontos no fim das rodadas.

- Num celular só, as respostas ficam **no papel**: o app cuida da letra, do tempo, da conferência e do placar, **100% offline** (RNF-01). Com a sala online, cada um escreve no próprio aparelho (STP-05).
- É uma partida da sessão, por jogador e sem turno (RF-03.8): só uma em andamento (RF-01.3), e entra no histórico (RF-09), no resumo e no ranking (RF-02.3) com o nome "Stop".
- Começa pela Partida offline ou online (RF-10.14) e roda numa tela própria (template T4 do [guia de interface](../../interface.md)).

## Requisitos

### STP-01 — Começar o jogo
- STP-01.1 O **"Stop"** fica na Partida offline e na online (RF-10.14) e pede 2 ou mais jogadores (RF-10.13). Jogam todos os da sessão.
- STP-01.2 **"Categorias"**: Nome, Animal, Comida, Objeto, Cor e Lugar vêm marcadas; Profissão, Marca, Filme ou série e Parte do corpo são sugestões. O grupo pode digitar outras em "Adicionar categoria", sem repetir. De 1 a 12 por partida.
- STP-01.3 **"Usar timer na rodada"** vem marcado, com 2 min, e o tempo muda com + e − como no RF-04.5. Desmarcado, a rodada fica sem timer. **"Rodadas"**: "Sem limite" (padrão, STP-01.7) ou "Número fixo", de 1 a 20 (começa em 5).
- STP-01.4 As letras difíceis (K, Q, W, X, Y e Z) ficam de fora, a não ser com a opção "Incluir letras difíceis".
- STP-01.5 A configuração do último Stop da sessão volta preenchida na próxima partida.
- STP-01.6 Com uma partida em andamento, a aba Jogar e a Partida offline ou online mostram **"Continuar Stop"**, que volta para ela.
- STP-01.7 Com as rodadas **"Sem limite"**, fechar uma rodada mostra o placar e pergunta **"Mais uma rodada?"**. "Mais uma rodada" já sorteia a letra seguinte, e "Encerrar e ver o resultado" termina a partida pelo placar.
- STP-01.8 **"Som no fim da rodada"** vem marcado. Desmarcado, o fim da escrita só vibra e avisa na tela, também nos aparelhos dos convidados. No papel e sem timer a opção não aparece, porque nada toca.

### STP-02 — Letra e escrita
- STP-02.1 **"Sortear letra"** mostra a letra em tamanho grande, com as categorias, e já começa o tempo. A letra não se repete na partida até todas saírem.
- STP-02.2 Quando o tempo acaba, o celular vibra e toca (STP-01.8). A rodada não fecha sozinha.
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

### STP-05 — Modo online
- STP-05.1 Pela Partida online, com a sala da sessão aberta (RF-14), o host sorteia a letra e ela aparece em todos os aparelhos ao mesmo tempo. O host também joga, no celular dele. Quem não tem aparelho escreve no papel (RF-14.5). Uma rodada começada sem sala continua no papel até fechar.
- STP-05.2 Cada um escreve as próprias respostas, até 40 letras por categoria. Ninguém vê as dos outros antes do "Stop!" (RF-14.8). O que já foi escrito vai para o host ao sair de cada campo, para não se perder se a página recarregar.
- STP-05.3 **"Stop!"** no aparelho do convidado só libera com todas as categorias preenchidas. No do host fica sempre liberado, porque quem está no papel grita. O toque de qualquer um encerra a escrita para todos. O tempo, que não pausa, também encerra a escrita quando acaba, com o host em qualquer tela.
- STP-05.4 Quando a escrita acaba, cada aparelho toca (STP-01.8), vibra e manda sozinho o que tinha escrito. Na conferência, o host vê quem parou e quais respostas ainda não chegaram.
- STP-05.5 **Pontos sugeridos:** 0 para resposta vazia ou que não começa com a letra, 5 para repetida e 10 para única. Maiúsculas e acentos não contam. O host corrige o que quiser, como no STP-03.2, e a correção vale mais que a sugestão. Quem está no papel começa com 10.
- STP-05.6 Os convidados acompanham a categoria que o host está conferindo, com as respostas e os pontos de todos. Entre as rodadas veem o placar. No "Mais uma rodada?" (STP-01.7), só o host responde.
- STP-05.7 No fim, todos veem a colocação final enquanto o host está nela.
- STP-05.8 **Um jogo online por vez** (FRA-01.4): com outro jogo em andamento na sala, o Stop não começa pela Partida online, e um que já estava em andamento segue só no celular do host. Com o Stop na sala, a Partida online oferece continuá-lo antes de começar outro jogo, as Funções secretas e Palavras esperam no celular do host e a Campainha fica só no celular do host (RF-19.5).

## Fluxo de telas

```
[Menu principal] ──► "Partida offline" ou "Partida online" ──► "Stop": configurar categorias, tempo, rodadas e letras ──► "Começar Stop"
   ──► [Rodada] placar ──► "Sortear letra" ──► [Letra] tempo, "Sortear outra letra" ──► "Stop!"
   ──► [Conferir] uma categoria por vez ──► "Fechar rodada" ──► [Rodada] seguinte
   ──► sem limite de rodadas: "Mais uma rodada?" ──► [Letra] seguinte ou [Colocação final]
   ──► última rodada ──► [Colocação final] ──► "Jogar de novo" / "Voltar ao menu"
```

## Regras confirmadas

- 2026-12-23 (Yuiti). O jogo segue a proposta da issue #129 com respostas no papel, pontos 10/5/0, categorias sugeridas e letras K, Q, W, X, Y e Z de fora por padrão.
- 2026-12-24 (Yuiti). "Stop!" continua com mais destaque que os botões do timer (STP-02.5).
- 2026-12-24 (Yuiti). O Stop pode começar sem número de rodadas: no fim de cada uma, o app pergunta se o grupo continua ou encerra (STP-01.7). Vale também para o Stop online.
- 2026-12-25 (Yuiti). O tempo da rodada é editável, com a opção sem timer (STP-01.3); "Sem limite" de rodadas vem escolhido; e dá para desligar o som antes de começar (STP-01.8).

## Itens em aberto

1. Começar por preset, como o Impostor e a Fodinha.
2. Confirmar com o Yuiti as escolhas do modo online (STP-05): "Stop!" do convidado só com tudo preenchido e o do host sempre liberado; o app sugere os pontos e só o host corrige; o tempo não pausa e encerra a escrita sozinho; e o jogo cede a sala aos outros, mas passa na frente das Funções secretas e de Palavras.
