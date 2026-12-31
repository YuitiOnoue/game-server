# Partida: turnos, placar e desfazer

> Requisitos: RF-03, RF-05, RF-11 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Condução de uma partida dentro da sessão: de quem é a vez, a pontuação, a condição de vitória e o desfazer. O cabeçalho mostra o nome salvo da partida (RF-10.4), ou “Partida” quando não há nome; em tela estreita, termina em reticências sem sobrepor os ícones.

## RF-03 — Ordem e controle de turnos
- RF-03.1 Indicar claramente de quem é a vez (jogador ou time).
- RF-03.2 Ordem circular padrão.
- RF-03.3 Regras opcionais, cada uma habilitável por checkbox:
  - inverter sentido;
  - pular jogador;
  - eliminar jogador.
- RF-03.4 Definir a ordem inicial (manual ou via sorteio — RF-06).
- RF-03.5 **Unidade do turno configurável por preset:**
  - **por jogador:** a vez roda entre os jogadores;
  - **por time:** a vez alterna entre os times;
  - **por time com rodízio interno:** a vez alterna entre os times e, dentro de cada time, roda o jogador da vez (ex.: quem desenha no Imagem & Ação).
- RF-03.6 **Tela de troca de vez:** no modo standalone, a cada mudança de vez o app exibe "Passe o celular para Fulano" antes de mostrar o turno. Com a [sala online](modo-online.md) aberta e todos os jogadores da partida conectados, a vez muda direto, sem essa tela (RF-14.5).
- RF-03.7 **Atalho para sortear times:** em "Nova partida", se a configuração é por time e a sessão ainda não tem times sorteados, aparece o botão "Sortear times". Ele abre o sorteio (RF-02) e o resultado oferece "Voltar para Partida offline", com a configuração preservada.
- RF-03.8 **Sem turno:** a unidade do turno "Sem turno" é para jogos em que o grupo não quer que o app controle a vez (ex.: Truco). A partida mostra os componentes escolhidos, sem "Vez de", sem "Passar a vez", sem "Passe o celular". Em "Nova partida" e no editor de presets somem a ordem inicial, as regras de turno e o timer por turno. Os times são exigidos se o placar ou outro componente for por time (RF-21).
- RF-03.9 **Exibição da ordem:** no painel "Vez de", a partida mostra a ordem a partir de quem tem a vez, no sentido atual, de um de três jeitos, escolhido em "Nova partida", no preset e em "Ajustes" (RF-10.5):
  - **Próximo** (padrão): "Próximo: Fulano" abaixo do nome da vez;
  - **Todos:** a ordem inteira numerada, com quem tem a vez em destaque (eliminados não aparecem; no rodízio interno, cada time com o jogador da vez dele);
  - **Ocultar:** só o nome de quem tem a vez.
- RF-03.10 **Fechar a rodada na última vez:** opção "Perguntar se quer fechar a rodada após todos jogarem", em "Nova partida" e no preset. A rodada completa termina quando todos jogaram pelo menos uma vez desde o último fechamento: por jogador ou por time, uma vez de cada posição da ordem; no rodízio interno, até o maior time passar por todos os seus jogadores (os times menores podem repetir alguém). Na última vez, "Passar a vez" oferece fechar a rodada: com a pergunta do acerto (RF-05.12), como a caixa "Fechar a rodada N", já marcada; sem ela, com "Fechar rodada e passar" ou "Só passar a vez". Se o grupo não fechar, a oferta volta no fim da volta seguinte. O botão "Fechar rodada" do placar continua valendo a qualquer momento e recomeça a contagem.

## RF-05 — Placar e pontuação
- RF-05.1 Pontuação por jogador ou por time.
- RF-05.2 Registro por rodada.
- RF-05.3 **Condição de vitória parametrizável por jogo**, por exemplo:
  - primeiro a atingir X pontos;
  - menor pontuação vence;
  - número fixo de rodadas.
- RF-05.4 O resultado da partida alimenta o ranqueamento da sessão (RF-02.3).
- RF-05.5 **Entrada de pontos** por botões rápidos (+1/−1) **e** por digitação do valor da rodada.
- RF-05.6 **Pontuação negativa** configurável por preset (permitir ou não).
- RF-05.7 Ao atingir a condição de vitória, o app **pergunta** se quer encerrar ("Fulano venceu, encerrar partida?"). O usuário pode confirmar ou continuar jogando.
- RF-05.8 **Empate configurável por preset:** registrar como empate, ou **"Grupo decide"**: ao encerrar empatado, o grupo escolhe o vencedor entre os empatados, **mantém o empate** (registrado como empate) ou encerra **sem vencedor** (ninguém ganha vitória nem empate no resumo; a colocação segue o placar).
- RF-05.9 **Colocação final:** ao encerrar, o placar da partida vira a "Colocação final", ordenada em 1º, 2º, 3º…
  - segue a condição de vitória (maior ou menor pontuação);
  - empatados dividem a posição (1º, 1º, 3º); quem vence o desempate manual (RF-05.8) fica em 1º e os outros empatados logo depois;
  - quem saiu no meio entra pela pontuação congelada, com a marca "(saiu)";
  - a mesma colocação aparece no resumo da sessão (RF-01.8) e serve para ordenar os jogadores (RF-01.12).
- RF-05.10 **Evolução do placar:** o ícone de gráfico no topo da tela da partida (em andamento ou encerrada) leva a uma tela com:
  - **gráfico de linhas** do total acumulado de cada jogador ou time, do início ao fim de cada rodada; linhas com o mesmo total no mesmo ponto ficam lado a lado, para nenhuma ficar escondida; tocar no gráfico mostra os totais da rodada mais próxima; passando de 8, o gráfico mostra os 8 primeiros colocados;
  - **tabela** com os pontos e o total de cada rodada, na ordem da colocação;
  - a evolução é **por rodada** (RF-05.2): a rodada aberta entra se já tem pontos e, sem nenhuma rodada fechada, a tela avisa para usar "Fechar rodada".
- RF-05.11 **Encerrar sem vencedor:** o diálogo "Encerrar partida?", aberto pelo ícone de encerrar no topo, tem também **"Encerrar sem vencedor"**, a qualquer momento, para a partida que parou no meio (alguém foi embora, acabou o tempo…).
  - A tela mostra "Partida interrompida / Sem vencedor" e o **placar de quando parou**, sem colocação; "Desfazer fim da partida" continua valendo.
  - Fica no histórico (RF-09.1) e no resumo da sessão (RF-01.8) como **"Sem vencedor (interrompida)"**, ninguém ganha vitória nem empate.
  - Fica **fora do ranqueado** (RF-02.3) e não serve para ordenar por colocação (RF-01.12).
  - Vale também para a Fodinha (FOD-06.2) e para o "Encerrar partida" do Impostor.
- RF-05.12 **Acertou ao passar a vez:** opção "Perguntar se acertou", com os "Pontos por acerto" (padrão 1), em "Nova partida" e no preset, para jogos como Mímica. "Passar a vez" pergunta "Time 2 acertou?" (ou "Fulano acertou?" no placar por jogador) com **Acertou (+N pontos)**, **Não acertou** e **Cancelar**. Os pontos vão para quem tinha a vez: o jogador no placar por jogador, o time (ou o time do jogador da vez) no placar por time. Com "Avisar e passar a vez" (RF-04.6), a mesma pergunta aparece quando o tempo zera. Os pontos, a passagem de vez e o fechamento da rodada (RF-03.10) são desfeitos juntos (RF-11). A opção não aparece na vez por time com placar por jogador, que não tem a quem dar o ponto.
- RF-05.13 **Alterar pontuação ao fechar rodada:** caixa desmarcada por padrão em "Nova partida", no preset e em "Ajustes" (RF-10.5), inclusive sem turno. Ao fechar pelo placar ou pela oferta da última vez (RF-03.10), o diálogo mostra o placar atual, o ajuste iniciado em zero (botões −/+ ou digitação) e o total previsto de cada jogador ou time ativo.
  - O placar inclui o acerto pendente (RF-05.12). O ajuste soma ou desconta pontos na rodada aberta. Se a pontuação negativa estiver desligada, o total não pode ficar abaixo de zero.
  - "Confirmar e fechar" aplica todos os ajustes antes de verificar a vitória. "Fechar sem alterar pontos" ignora os ajustes e mantém o acerto. "Cancelar" não grava nada e mantém a vez e a rodada.
  - O fechamento, os ajustes e, quando houver, o acerto e a passagem de vez são desfeitos juntos (RF-11).
- RF-05.14 **Identificação por cor:** o placar e a colocação final mostram, ao lado do nome de quem pontua, um peão na cor dele, com a inicial do jogador ou o número do time; o diálogo de fechamento mostra uma ficha. Na sala online, o placar do convidado tem os mesmos peões (RF-14.14). A vez atual e a tela de passar o celular são um painel cheio na cor de quem joga. O nome de um jogador usa sua cor da sessão (RF-01.15). O nome de um time usa a cor correspondente ao número do time. A mesma regra vale para o próximo, a ordem completa e o diálogo de passagem da vez. O gráfico usa as mesmas cores. A paleta de oito cores (RNF-11) se repete nas partidas maiores, e o gráfico usa traços diferentes quando exibe linhas da mesma cor.
- RF-05.15 **Placar legível de longe:** no celular do host, os nomes do placar têm letra de 20 px ou mais. Em tela estreita, o peão e os espaços diminuem para o nome caber ao lado dos botões. Um nome que, mesmo assim, não cabe ao lado dos botões −/+ fica numa linha só dele, acima dos botões. Os pontos da rodada aberta aparecem abaixo do nome, com sinal ("+2", "-1"), só quando não são zero.

## RF-11 — Desfazer
- RF-11.1 Desfazer a **última ação** da partida (marcação de ponto, passagem de vez, eliminação, sorteio).
- RF-11.2 Apenas um nível de desfazer. Desfazer o fim reabre a partida quando não há outra do mesmo jogo em andamento (RF-01.3). Se já houver uma, o resultado fica salvo e a tela oferece abrir a que está em andamento.
- RF-11.3 **Confirmação:** nos jogos em andamento e nas telas de resultado, "Desfazer" é um ícone no topo ([guia de interface](../../interface.md#cabeçalho)). O toque abre uma confirmação que diz o que será desfeito (ex.: "Desfazer pontos?"), e só "Desfazer" muda o jogo. Se o tempo da vez acabar com ela aberta, a vez não passa sozinha.

## Regras confirmadas

- 2026-12-29 (Yuiti): a tela da partida usa o nome salvo do jogo no título, ou “Partida” se estiver vazio (RF-10.4).
- **Vez em painel colorido e placar com peões (RF-05.14), aprovado pelo Yuiti em 2026-12-30,** junto com o visual “Peças”.
- **Placar legível de longe (RF-05.15), aprovado pelo Yuiti em 2026-12-24.**
- **Pontuação ao fechar a rodada (RF-05.13), decidido com o Yuiti em 2026-12-12:** a edição do placar durante a rodada continua disponível. No fechamento, o grupo informa só a diferença que ainda falta lançar.

> Decisões confirmadas em 2026-12-03 durante a implementação da partida (RF-03, RF-05, RF-11, RF-01.7).

- **Várias partidas em andamento, uma por jogo** (RF-01.3, decisão de 2026-12-06).
- **Pular (RF-03.3):** quem tem a vez abre mão dela e não joga. A vez vai para o próximo no sentido atual.
- **Rodadas (RF-05.2):** a rodada é fechada **manualmente**, pelo botão "Fechar rodada" ou pela oferta da última vez (RF-03.10). Não há fechamento automático quando todos jogam.
- **Jogador que sai no meio da partida (RF-01.7):** sai da ordem de turnos sem contar como eliminação e **continua no placar com os pontos congelados**.
- **Jogador que chega no meio da partida (RF-01.7):** entra no fim da ordem (ou no fim do time escolhido) e pode começar com **pontos iniciais digitados** (padrão zero). Sem pontuação negativa, um valor abaixo de zero vira zero.
- **Rodízio interno por time (RF-03.5):** um jogador eliminado sai do time. O time que fica sem jogadores sai da partida.
- **Sem turno (RF-03.8), pedido do Yuiti em 2026-12-06:** opção na unidade do turno; o preset de exemplo Truco passa a usá-la.
- **Colocação e evolução (RF-05.9, RF-05.10), decididas com o Yuiti em 2026-12-06:** a colocação final é a classificação da partida pelo placar, e a evolução é por rodada (não por lançamento de pontos), o que também vale para partidas antigas.
- **Exibição da ordem e saída do "Grupo decide" (RF-03.9, RF-05.8), pedido do Yuiti em 2026-12-06:** a ordem pode mostrar o próximo (padrão), todos ou nenhum; no "Grupo decide" o empate também pode ser mantido ou ficar sem vencedor.
- **Encerrar sem vencedor (RF-05.11), decidido com o Yuiti em 2026-12-10:** a partida interrompida fica no histórico e fora do ranqueado; o botão não leva texto de dica. Em 2026-12-15: o botão é âmbar (`warning`), diferente do "Encerrar" vermelho e do "Cancelar" ([guia de interface](../../interface.md#diálogos)).
- **Acertou ao passar a vez e fechar a rodada (RF-05.12, RF-03.10), pedido do Yuiti em 2026-12-10:** em jogos de turno com placar, como Mímica, "Passar a vez" pergunta se acertou e soma o ponto; na última vez da rodada oferece fechar a rodada. Viram opções da "Nova partida" e do preset, e o preset de exemplo Mímica já vem com as duas ligadas.
- **Desfazer com confirmação (RF-11.3), decidido com o Yuiti em 2026-12-23:** o botão sai do rodapé e vira ícone no topo, em todos os jogos.
- **Atalho de sorteio (RF-03.7), pedido do Yuiti em 2026-12-05:** sem times sorteados, "Nova partida" por time leva ao sorteio e volta para a mesma tela.
