# Sessão e jogadores

> Requisitos: RF-01 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Criação, retomada, troca e arquivamento de sessões, e o gerenciamento dos jogadores de cada sessão.

## RF-01 — Sessão e jogadores
- RF-01.1 Criar uma sessão, com **nome opcional**. Se o nome ficar vazio, ela recebe a data e a hora de criação (ex.: "30/11/2026 20:15").
- RF-01.2 Adicionar, editar, remover e reordenar jogadores digitando nomes.
- RF-01.3 Iniciar uma ou mais partidas dentro da sessão. **Várias podem ficar em andamento ao mesmo tempo, no máximo uma por jogo.**
  - O jogo de uma partida de placar é o nome dela (o preset ou o "Nome no ranking"), comparado como no ranking (RF-02.3.2); as partidas sem nome ("Partida livre", RF-10.4) contam como um jogo só. Cada jogo pronto (ex.: Impostor) também tem no máximo uma partida em andamento.
  - A aba Jogar mostra um botão **"Continuar <jogo>"** para cada partida em andamento (ex.: "Continuar Truco", "Continuar Impostor"); a partida sem nome aparece como **"Continuar partida"**. "Partida offline" e "Partida online" ficam sempre visíveis (RF-10.14).
  - Na "Nova partida", escolher (ou digitar) um jogo que já tem partida em andamento troca "Começar partida" por "Continuar <jogo>".
- RF-01.4 Os jogadores são cadastrados em cada sessão. O nome liga cada um ao seu [perfil](perfis.md), que vale para todas as sessões (RF-18).
- RF-01.5 A sessão é **encerrada manualmente** pelo usuário. Até lá ela fica aberta e pode ser retomada (inclusive em outro dia).
  - Ao encerrar, a sessão é **arquivada**: fica disponível **apenas para consulta** e **não pode ser reaberta**.
  - **Excluir** só é possível para sessões arquivadas (fluxo: aberta → arquivada → excluída).
  - Endereços antigos das telas da sessão arquivada abrem a consulta do resumo. Gravações iniciadas antes do encerramento só são aplicadas enquanto a sessão está aberta.
- RF-01.6 **Retomada automática:** o estado da sessão é salvo continuamente. Se o app for fechado ou morto pelo sistema, tudo volta exatamente de onde parou.
  - Vale para tudo o que a sessão guarda: jogadores, último sorteio de times, dados personalizados, seleção atual da tela de dados, histórico de jogadas e partida em andamento (vez, placar e, quando existirem, timer, funções distribuídas e palavras já sorteadas).
- RF-01.7 Jogadores podem ser **adicionados ou removidos a qualquer momento** pelo menu principal. Se um jogador removido estava no último sorteio, ele **apenas sai do time**; o restante do sorteio é mantido. Isso vale também durante as partidas (ex.: alguém chegou ou foi embora): a ordem de turnos e o placar das partidas de placar em andamento se ajustam. Os jogos prontos seguem as regras de seus participantes. Em [Quem sou eu?](../jogos/quem-sou-eu.md), a roda e os nomes ficam fixos a partir do início (QSE-06.1). Com várias partidas que perguntam time ou pontos iniciais, a tela Jogadores pergunta para cada uma, pelo nome do jogo. Quem entra pelo próprio aparelho na sala online com um nome novo só joga a partir da próxima partida (RF-14.4).
  - **Remover pergunta antes quando há jogo em andamento:** o ✕ abre "Remover Caio?", que diz o que muda (a pessoa sai da partida e, se o celular dela está na sala online, ele é desconectado). Sem jogo em andamento, remove com um toque.
  - **Voltar com os pontos:** ao adicionar na tela Jogadores o nome de quem saiu de uma partida com placar por jogador em andamento, o app pergunta "Devolver os pontos de Caio?". Quem aceita volta em todas as partidas de placar em andamento com a mesma linha, os mesmos pontos e a mesma cor, no fim da ordem e no time em que estava. "Entrar como novo" começa com os pontos iniciais da tela e mantém a linha "(saiu)". No Meu top 5, quem volta só joga na próxima partida (TOP-01.5).
- RF-01.8 **Resumo ao encerrar a sessão:** tela com o resultado de cada partida (com a colocação final, RF-05.9), vencedores por jogo e placar geral da sessão. As estatísticas que somam várias sessões ficam no perfil do jogador (RF-18.6).
- RF-01.9 **Mínimo de 1 jogador** por sessão (uso solo de utilitários como cara ou coroa e dados).
- RF-01.10 **Nomes de jogadores não podem se repetir** dentro da sessão.
- RF-01.11 **Múltiplas sessões:** podem existir várias sessões abertas, mas só uma fica **ativa** por vez. O usuário troca a sessão ativa por uma lista de sessões abertas. A lista **sempre é exibida**, mesmo quando há apenas uma sessão aberta.
- RF-01.12 **Ordenar jogadores:** o botão "Ordenar" na tela Jogadores oferece **Por colocação**, **Alfabética**, **Aleatória** e **Por cadastro**.
  - A ordenação **muda a ordem da sessão** (a mesma do reordenar, RF-01.2), que vale para a ordem "Lista" da Nova partida, o dado e a roleta "Jogadores" e o timer "Por jogador".
  - **Por colocação** usa a colocação (RF-05.9) da **última partida encerrada com colocação**, pela data de término: empatados mantêm a ordem atual, quem não jogou aquela partida vai para o fim e, numa partida por time, cada jogador fica com a posição do time. Partidas interrompidas (RF-05.11) ficam de fora. Se o grupo optar por ficar sem vencedor no desempate (RF-05.8), vale a colocação pelo placar. A opção fica desativada enquanto nenhuma partida tiver colocação.
  - **Alfabética** ignora maiúsculas e acentos; **Por cadastro** volta à ordem em que os jogadores entraram na sessão; **Aleatória** embaralha todos.
  - As partidas em andamento **não mudam** (vez e ordem dos turnos): a nova ordem vale a partir da próxima.
- RF-01.13 **Menu da sessão em abas:** três abas fixas embaixo da tela, cada uma com ícone desenhado e nome (RNF-06); a escolhida fica em azul, com o ícone numa pastilha azul clara. O menu abre na aba **Jogar**. A aba escolhida continua ao voltar de outra tela.
  - **Jogar:** jogadores, já separados por time quando há sorteio (RF-02.9), um "Continuar <jogo>" para cada partida em andamento (RF-01.3), "Partida offline", "Partida online" (RF-10.14), "Sortear times" e "Sortear personagens" (RF-16), os dois com o ícone de versão online da aba Ferramentas e a legenda dele no fim da aba. Todos os jogos começam por uma das duas partidas.
  - **Ferramentas:** "Dados e moeda", "Roleta", "Timer", "Contadores", "Dedos na tela", "Campainha" (RF-17, RF-19) e "Palavras" (RF-08.8). Os históricos de dados e da roleta abrem pelo topo dessas telas (RF-06.11). No canto da carta, um ícone marca as ferramentas que também funcionam online, Dados e moeda, Roleta, Campainha e Palavras, e a legenda logo abaixo delas explica: "Também funciona online, com a sala aberta". Com a sala aberta e sem um jogo online nela, a legenda passa a ser "Sala aberta: aparece no celular de todos". Cada ferramenta tem uma carta só, e é a sala que decide onde ela aparece. No fim, sob o título "Listas do app", ficam **"Presets"** (RF-10) e **"Dicionário"** (RF-08.1), que valem para todas as sessões. Fora de uma sessão aberta, não há como abrir essas telas.
  - **Sessão:** "Jogadores", "Perfis" (RF-18.4, vale para todas as sessões), "Sala online" (RF-14.2), "Histórico de partidas" (RF-09.3), "Trocar sessão", "Sair da sessão" (RF-01.14) e "Encerrar sessão".
- RF-01.14 **Sair da sessão:** o menu da sessão não tem seta no topo. Para ir à tela inicial, o botão **"Sair da sessão"** da aba Sessão sai direto, sem perguntar. O voltar do Android (e o do navegador, na versão web) pergunta "Sair da sessão?" antes de sair. Nos dois casos a sessão continua salva e aberta; "Cancelar" fica no menu. "Trocar sessão" e "Encerrar sessão" não perguntam de novo. Tocar duas vezes seguidas na seta de outra tela volta só uma tela, sem sair da sessão.

- RF-01.15 **Identificação por cor:** os nomes de jogadores têm um marcador visual nas telas da sessão, dos jogos, das ferramentas, do histórico e da sala online. A cor é atribuída na ordem de cadastro e fica associada ao ID do jogador na sessão. Reordenar, renomear, sortear times ou remover alguém preserva as cores de quem participou. A paleta de oito cores (RNF-11) se repete a partir do nono cadastro. Na criação da sessão, os marcadores seguem a lista que será cadastrada.
  - O nome permanece legível nos temas claro e escuro. Registros antigos cuja identidade não pode ser confirmada usam um marcador neutro.

## Regras confirmadas

- 2026-12-30 (Yuiti): na aba Jogar, jogadores e último sorteio ficam num bloco só, com um time ao lado do outro, para cada nome aparecer uma vez (RF-01.13, RF-02.9).
- 2026-12-13 (Yuiti): estender os marcadores às telas que exibem nomes, incluindo ferramentas, histórico e sala online (RF-01.15).

- 2026-12-06 (Yuiti): a sessão pode ter várias partidas em andamento, e o botão de continuar mostra o nome do jogo ("Continuar Impostor"); sem nome, "Continuar partida" (RF-01.3). Limite: uma por jogo.
- 2026-12-06 (Yuiti): a ordenação da tela Jogadores muda a ordem real da sessão, e "Por colocação" usa a última partida encerrada (RF-01.12).
- 2026-12-06 (Yuiti): o menu da sessão estava poluído; escolheu as abas embaixo (RF-01.13) em vez de submenu ou seções na mesma tela.
- 2026-12-08 (Yuiti): voltar do menu da sessão para a tela inicial pede confirmação (RF-01.14).
- 2026-12-24 (Yuiti): com jogo em andamento, remover um jogador pede confirmação, e quem volta pode recuperar os pontos; sem querer os pontos, entra como novo e a linha "(saiu)" fica (RF-01.7).
- 2026-12-25 (Yuiti): cada ferramenta tem um botão só, também quando funciona offline e online; com a sala aberta, ela aparece no celular de todos (RF-01.13, RF-19.1).
- 2026-12-30 (Yuiti): os destinos do menu ficam em forma de carta de baralho, azuis nas partidas e brancas nas ferramentas; a legenda de versão online vem depois dos botões, nas abas Jogar e Ferramentas (RF-01.13).
- 2026-12-11 (Yuiti): o menu da sessão fica sem seta no topo, e "Sair da sessão" na aba Sessão leva à tela inicial (RF-01.14). Presets e Dicionário saem da tela inicial e vão para o fim da aba Ferramentas (RF-01.13).
