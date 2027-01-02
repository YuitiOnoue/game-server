# Palavra proibida

> Prefixo: PRO · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-02 (times), RF-03 (turnos), RF-05 (placar), RF-08 (dicionário), RF-11 (desfazer), RF-14 (modo online)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo do jogo

Em times. Na vez de cada time, um jogador descreve palavras para os colegas sem falar nenhuma das proibidas, até o tempo acabar. Cada acerto vale 1 ponto, e ganha o time com mais pontos no fim das rodadas. Na Partida online, também dá para jogar sem times (PRO-07).

- Roda no passa e repassa, **100% offline** (RNF-01), com um celular só. Pela Partida online, cada um joga no próprio aparelho (PRO-06).
- É uma partida da sessão, por time com rodízio interno (RF-03.5): só uma em andamento (RF-01.3), e entra no histórico (RF-09), no resumo e no ranking (RF-02.3) com o nome "Palavra proibida".
- Começa pela Partida offline ou pela online (RF-10.14) e roda numa tela própria (template T4 do [guia de interface](../../interface.md)).

## Requisitos

### PRO-01 — Começar o jogo
- PRO-01.1 A **"Palavra proibida"** fica na Partida offline e na online (RF-10.14) e pede 4 ou mais jogadores (RF-10.13), ou 3 na online, por causa do "Sem times" (PRO-07.1). O jogo usa os times do último sorteio e exige 2 ou mais times, cada um com pelo menos 2 jogadores. **"Sortear times"** (ou "Sortear outros times") abre o sorteio, e o resultado oferece "Voltar para Palavra proibida".
- PRO-01.2 Em **"De onde vêm as palavras"** (RF-08.11), o padrão é **"Dicionário"**: as palavras vêm de uma **"Categoria"** ou de todas (RF-08.7). Só entram palavras com proibidas, e elas não se repetem na sessão até acabarem (RF-08.3). Se a categoria for apagada no meio da partida, o sorteio passa a usar todas.
- PRO-01.3 **"Tempo por vez"**: 30 s, 1 min (padrão), 1min30 ou 2 min.
- PRO-01.4 **"Rodadas"**: de 1 a 20 (padrão 3). **"Pontos perdidos por palavra proibida"**: de 0 a 10 (padrão 0).
- PRO-01.5 Com uma partida em andamento, a aba Jogar e as duas partidas mostram **"Continuar Palavra proibida"**, que volta para ela.
- PRO-01.6 A configuração da última partida da sessão volta preenchida na próxima.
- PRO-01.7 Com **"Escritas pelo grupo"**, o botão vira **"Escrever palavras"**. O celular passa por todos dos times, e cada um escreve em segredo as suas palavras (3, configuráveis de 1 a 10) com as **proibidas** de cada uma, separadas por vírgula. O app não aceita palavra repetida nem palavra sem proibida. Quando o último guarda, a partida começa.
  - Um time só recebe palavras escritas pelos **outros times**, e cada palavra sai uma vez só na partida.
  - As palavras valem só para aquela partida. "Jogar de novo" pede palavras novas. "Cancelar rodada de palavras" ou sair da tela antes do fim descarta o que foi escrito.
- PRO-01.8 **Palavras novas no meio da partida:** se acabarem as palavras dos outros times durante a vez, ela termina e vai para a conferência (PRO-04.1). Antes da próxima vez de um time sem palavras para receber, a tela mostra "Acabaram as palavras para o Time N" e o botão **"Nova rodada de palavras"**: todos dos times escrevem de novo, como no PRO-01.7, e as novas se somam às que restam. Uma palavra que já foi escrita na partida não é aceita.
- PRO-01.9 **Opções da Partida online:** só nela, a configuração tem também:
  - **"Outro time pode ver a palavra"**, ligada por padrão. Desligada, só quem descreve vê a palavra (PRO-06.1, PRO-06.2).
  - **"Som"** e **"Vibrar"**, desligados por padrão, para o aviso de tempo esgotado (PRO-03.5) nos aparelhos em que ele toca (PRO-06.4).

### PRO-02 — Passar o celular
- PRO-02.1 Em cada rodada, todos os times jogam uma vez. Quem descreve muda a cada vez do time.
- PRO-02.2 A tela mostra "Passe o celular para <nome> (Time N)" e o placar. Deslizar mostra a primeira palavra e já começa o tempo. Os outros times podem olhar a tela para conferir as proibidas.

### PRO-03 — A vez
- PRO-03.1 A tela mostra o tempo, a palavra e as proibidas em letra grande.
- PRO-03.2 **"Acertou"** conta 1 ponto e mostra a próxima palavra.
- PRO-03.3 **"Pular"** mostra a próxima palavra, sem limite e sem perder ponto.
- PRO-03.4 **"Disse uma proibida"** mostra a próxima palavra. Tira os pontos escolhidos no PRO-01.4, e o placar pode ficar negativo.
- PRO-03.5 Quando o tempo acaba, o celular vibra e toca. Na Partida online, segue as opções do PRO-01.9.
- PRO-03.6 **"Pausar"**, minimizar o app ou sair da tela para o tempo e esconde a palavra. "Continuar" segue de onde parou.

### PRO-04 — Conferir a vez
- PRO-04.1 Com o tempo esgotado, a tela lista as palavras da vez. A que estava na tela entra como "Pulou". Se não houver mais palavras no meio da vez, ela acaba e vai para a conferência.
- PRO-04.2 O grupo corrige cada palavra entre "Acertou", "Pulou" e "Proibida".
- PRO-04.3 O total da vez aparece no topo e muda com as correções.
- PRO-04.4 **"Confirmar e passar a vez"** soma os pontos ao time e passa a vez. Quando todos os times jogaram, fecha a rodada.

### PRO-05 — Fim, desfazer e saída de jogador
- PRO-05.1 Confirmar a última vez da última rodada encerra a partida e mostra o vencedor (ou o empate) e a colocação final (RF-05.9). "Jogar de novo" volta para a configuração e mantém a Partida offline ou online (RF-14.16). "Encerrar", ícone no topo, termina antes, pelo placar ou sem vencedor (RF-05.11).
- PRO-05.2 **"Desfazer"** volta a última vez confirmada para a conferência, inclusive depois do fim. Desfazer um "Encerrar" no meio da vez volta com ela pausada. Começar a vez seguinte apaga o desfazer. É um ícone no topo e pede confirmação (RF-11.3).
- PRO-05.3 O estado fica salvo a cada palavra (RF-01.6). Se quem descreve sai da sessão, a vez recomeça com o próximo do time; se sai durante a conferência, a vez continua valendo. As outras entradas e saídas seguem o RF-01.7.

### PRO-06 — Modo online
Vale para a Palavra proibida começada pela Partida online (RF-10.14), com a [sala](../funcionalidades/modo-online.md) aberta; pela Partida offline, ela fica só no celular do host (RF-14.16). As regras são as mesmas, e a partida continua conduzida no celular do host. Quando a vez é de quem está com o próprio aparelho, o celular do host mostra ao dono dele só o que o papel dele na vez permite.

- PRO-06.1 **Quem descreve** vê a palavra e as proibidas no próprio aparelho. Nele toca em "Começar", "Acertou", "Pular", "Pausar" e "Continuar". "Disse uma proibida" não aparece no aparelho dela, a não ser que os outros times não possam ver a palavra (PRO-01.9): aí é ela quem marca, com a confirmação do PRO-06.2. A vez que corre no celular do host, inclusive a do próprio host, usa a tela do PRO-03, com todos os botões.
- PRO-06.2 **Os outros times** conferem a palavra e as proibidas, com o botão **"Disse uma proibida"** (PRO-03.4). As duas ficam escondidas e só aparecem enquanto a pessoa segura **"Segure para ver a palavra"**, inclusive no celular do host, para quem adivinha não ler no celular do lado. Soltar o dedo, sair da tela ou minimizar o app esconde de novo; com leitor de tela, o toque duplo alterna. "Disse uma proibida" **pede confirmação**, com o tempo correndo; se a palavra muda ou a vez para, a pergunta some. Só a primeira confirmação em cada palavra vale. Com "Outro time pode ver a palavra" desligada, os aparelhos dos outros times não recebem a palavra e não têm o botão. Se ninguém dos outros times tem aparelho, a correção fica para a conferência.
- PRO-06.3 **Os colegas de quem descreve** veem só o tempo, os acertos da vez e o placar. O aparelho deles nunca recebe a palavra durante a vez (RF-14.8). O mesmo vale para o host que não está em nenhum time.
- PRO-06.4 **A conferência fica no host** (PRO-04). Os aparelhos acompanham a lista e os pontos, sem corrigir. No fim, todos veem o resultado e a colocação final enquanto o host está nessa tela. O aviso de tempo esgotado (PRO-01.9) sai no aparelho de quem descreve e no do host.
- PRO-06.5 **Host ausente:** o toque numa palavra feito sem o host fica guardado e vale quando ele volta (RF-14.9). "Começar", "Pausar" e "Continuar" só valem com o host presente.
- PRO-06.6 **Sem aparelho ou desconectado:** a vez de quem não tem aparelho segue no celular do host, com "Passe o celular" (RF-14.5). Se quem descreve cai no meio da vez, ela pausa e continua no celular do host. O host também pode trazer a vez com **"Jogar neste celular"**, pausar e continuar. Se o host minimiza o app ou sai da tela, a vez pausa para todos.
- PRO-06.7 **Palavras escritas pelo grupo:** todos escrevem ao mesmo tempo, cada um no próprio aparelho, com as regras do PRO-01.7. O host escreve no dele, que depois passa por quem não tem aparelho e então mostra quantos já escreveram e quem falta. Se alguém caiu, **"Escrever neste celular"** passa este celular por todos os que faltam. A nova rodada de palavras (PRO-01.8) funciona do mesmo jeito.
- PRO-06.8 **Um jogo online por vez** (FRA-01.4): com o Impostor, Adivinhe a frase, Meu top 5, Ordem Secreta, Quem é mais provável? ou Quem sou eu? em andamento na sala, a Palavra proibida não começa pela Partida online, e uma que já estava em andamento segue só no celular do host. Com ela na sala, a Partida online oferece continuá-la antes de começar outro jogo, as Funções secretas esperam no celular do host e a Campainha fica só no celular do host (RF-19.5).
- PRO-06.9 **Cor dos jogadores:** o nome de quem descreve e o do dono do aparelho aparecem com a cor de identificação (RF-01.15).

### PRO-07 — Sem times
Só na Partida online. Cada um joga por si: um descreve, e todos os outros adivinham. O que não está aqui segue os outros requisitos.

- PRO-07.1 **"Times"**, na configuração, tem **"Com times"** (padrão) e **"Sem times"**, que já vem escolhido na primeira partida da sessão com 3 jogadores. "Sem times" pede 3 ou mais jogadores, não usa o sorteio de times e volta para 1 rodada; em cada rodada, todos descrevem uma vez. "Outro time pode ver a palavra" (PRO-01.9) não aparece.
- PRO-07.2 **Só quem descreve** recebe a palavra e as proibidas durante a vez, inclusive no celular do host (RF-14.8). Os outros veem o tempo, os acertos e o placar. Na vez de quem está sem aparelho, no celular do host, a tela avisa que quem emprestou o celular também adivinha.
- PRO-07.3 **"Acertou"** abre **"Quem acertou?"** com os nomes, e o tempo continua correndo. O toque no nome dá 1 ponto a quem acertou e 1 a quem descreveu e traz a próxima palavra. "Voltar à palavra" desiste. Se o tempo acaba ou a vez para antes da escolha, a palavra não conta como acerto.
- PRO-07.4 **Conferência:** "Disse uma proibida" não aparece durante a vez. No fim, o host marca "Proibida", que tira de quem descreveu os pontos do PRO-01.4, e pode trocar quem acertou. Um acerto sem nome não deixa confirmar a vez.
- PRO-07.5 **Palavras escritas pelo grupo:** todos escrevem, e ninguém descreve a palavra que escreveu. Quem adivinha vê o aviso "Se a palavra é sua, não responda."
- PRO-07.6 **Fim e saída de jogador:** o placar e a colocação final são por jogador. Se quem descreve sai da sessão, a vez acaba e passa para o próximo; na conferência, os pontos dela entram antes. Se era a última vez da rodada ou da partida, ela fecha do mesmo jeito.

## Fluxo de telas

```
[Menu principal] ──► "Partida offline" ou "Partida online" ──► "Palavra proibida": configurar times, origem das palavras, tempo, rodadas
   ├─ "Sem times" (só na online) ──► todos os da sessão jogam, sem sorteio
   ├─ "Sortear times" ──► [Configurar sorteio] ──► [Resultado dos times] ──► "Voltar para Palavra proibida"
   ├─ "Escrever palavras" ──► "Passe o celular" (um por jogador) ──► palavras e proibidas ──► começa o jogo
   └─ "Começar Palavra proibida" ──► "Passe o celular" ──► deslizar ──► [Vez] "Acertou" / "Pular" / "Disse uma proibida"
        ──► tempo esgotado ──► [Conferir] ──► "Confirmar e passar a vez" ──► "Passe o celular"
        ──► acabaram as palavras do grupo ──► "Nova rodada de palavras" ──► "Passe o celular"
        ──► sala online: a vez abre no aparelho de quem descreve ──► "Começar" ──► [Vez] ("Jogar neste celular" traz para o host)
        ──► última vez ──► [Colocação final] ──► "Jogar de novo" / "Voltar ao menu"
```

## Regras confirmadas

- 2026-12-23 (Yuiti). O jogo segue a proposta da issue #130 com 1 ponto por acerto, pulos sem limite e conferência no fim da vez.
- 2026-12-23 (Yuiti). O jogo usa a mesma escolha de origem das palavras dos outros, com "Escritas pelo grupo" (PRO-01.7).
- 2026-12-24 (Yuiti). Um time só recebe palavras escritas pelo outro time. Elas não voltam a valer: quando acabam, o grupo escreve palavras novas (PRO-01.7, PRO-01.8).
- 2026-12-24 (Yuiti). No modo online, a palavra e as proibidas ficam escondidas nos celulares dos outros times e aparecem ao segurar (PRO-06.2).
- 2026-12-25 (Yuiti). Os pontos perdidos por palavra proibida são escolhidos antes de começar, com zero por padrão (PRO-01.4).
- 2026-12-25 (Yuiti). Na Partida online, "Outro time pode ver a palavra" vem ligada, e "Som" e "Vibrar" vêm desligados (PRO-01.9). O convidado confirma depois de tocar em "Disse uma proibida" (PRO-06.2).
- 2026-12-25 (Yuiti). Na Partida online, o jogo também pode ser sem times, sem fiscal: todos adivinham, a proibida só é marcada na conferência, e cada acerto dá 1 ponto a quem acertou e 1 a quem descreveu (PRO-07).

## Itens em aberto

1. Começar por preset, como o Impostor e a Fodinha.
2. Confirmar com o Yuiti as escolhas do modo online (PRO-06): quem descreve no próprio aparelho só tem "Disse uma proibida" quando os outros times não veem a palavra, mas a vez no celular do host sempre tem; vale a primeira confirmação em cada palavra, sem consultar os outros times; a conferência é só do host; se quem descreve cai, a vez pausa e segue no celular do host; e o jogo cede a sala ao Impostor, Adivinhe a frase, Meu top 5 e Quem sou eu?, mas passa na frente das Funções secretas.
