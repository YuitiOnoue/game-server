# Divisão de times

> Requisitos: RF-02 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Sorteio de times nos modos aleatório, manual e (futuramente) ranqueado, com restrições de formação.

## RF-02 — Divisão de times
- RF-02.1 Modo **aleatório**.
- RF-02.2 Modo **manual** (usuário arrasta/atribui jogadores aos times).
- RF-02.3 Modo **ranqueado**: equilibra os times com base nos resultados das partidas anteriores **da mesma sessão**.
  - RF-02.3.1 **Critério de força configurável por preset**, combinando: número de vitórias, pontos acumulados e posição final em cada partida.
  - RF-02.3.2 O ranking é **separado por jogo/preset** dentro da sessão (o resultado do Truco não influencia os times do Imagem & Ação).
  - RF-02.3.3 Sem histórico (primeira partida daquele jogo na sessão), o modo ranqueado fica **indisponível**. Só os modos aleatório e manual são oferecidos.
- RF-02.4 Configurar o número de times (**2 ou mais**) ou o número de jogadores por time.
- RF-02.5 **Restrições de formação**, que valem para os modos aleatório e ranqueado:
  - **Fixar jogador em um time** ("sentado"): ele não entra no sorteio. Os demais são marcados como aleatórios.
  - **Sempre juntos:** dois ou mais jogadores ficam no mesmo time (ex.: casal).
  - **Sempre separados:** dois ou mais jogadores ficam em times opostos (ex.: rivalidade).
  - Se as restrições forem impossíveis de cumprir (ex.: 3 "sempre separados" em 2 times), o app avisa e não sorteia.
  - As restrições **ficam salvas na sessão** e vêm preenchidas no próximo sorteio. Elas só podem ser configuradas **na tela de sorteio**.
- RF-02.6 Cada time precisa ter **pelo menos 1 jogador**. O app **não exibe** quantidades de times maiores que o número de jogadores, e **não exibe** "Sortear times" no menu quando a sessão tem menos de 2 jogadores.
- RF-02.7 **Divisão desigual:** se os jogadores não se dividem igualmente (ex.: 7 em 2 times, 4×3), o app **avisa antes de sortear** e o usuário confirma ou ajusta a configuração.
- RF-02.8 **Nomes de times fixos** ("Time 1", "Time 2", …). Renomear e escolher cores ficam para o futuro.
- RF-02.9 O **último sorteio** fica salvo na sessão e é **exibido no menu principal**.
- RF-02.10 **Resultado de jogo fora do app:** para jogos que acontecem fora do app (sem partida, placar ou turnos), o usuário registra quem venceu direto no menu principal.
  - No card do último sorteio (RF-02.9), um botão **"Informar resultado"** mostra uma opção por time ("Time 1 venceu", "Time 2 venceu"…) e **"Empate"**.
  - Guarda **só o vencedor** (ou empate geral), mesmo com 3 ou mais times. Posições (1º, 2º, 3º) e empate entre só alguns times ficam para o futuro *(decidido em 2026-12-04)*.
  - O nome do jogo é **opcional**. Se ficar vazio, o resultado aparece como "Jogo fora do app".
  - Só pode haver **um resultado por sorteio**. Depois de registrado, o card mostra o resultado (ex.: "Time 2 venceu") com a opção de **desfazer**, que vale até o próximo sorteio.
  - Logo após registrar o resultado, o app mostra o atalho **"Sortear novos times?"**. Ele abre a tela de sorteio com a configuração e as restrições salvas (RF-02.5).
  - O resultado entra no **resumo da sessão** (RF-01.8) como uma partida, com a vitória contada para cada jogador do time vencedor. Ele também alimenta o **modo ranqueado** (RF-02.3), agrupado pelo nome do jogo.
  - Não é possível registrar resultado enquanto houver uma partida em andamento na sessão: nesse caso, o vencedor sai do placar da partida (RF-05.7).

## Regras confirmadas

- A tela de resultado do sorteio **exibe os times** e oferece **apenas "Voltar ao menu principal"**. Não há botão de ressortear nela: para sortear de novo, o usuário volta ao menu e entra em "Sortear times" (ou usa o atalho do RF-02.10).

Decisões da implementação do RF-02.10 (2026-12-05), a validar:
- Só aparecem como opção os times que ainda têm jogadores (um time esvaziado por remoções não pode vencer).
- **Empate** conta como empate para cada jogador do sorteio no resumo da sessão.
- O resultado guarda os times do momento do registro: quem sai da sessão depois continua aparecendo no resumo.
- No resumo, o resultado aparece como "Nome do jogo: Time 2 venceu", na ordem em que foi registrado entre as partidas.

## Itens em aberto

- **Ranqueamento.** Critérios definidos (RF-02.3.1). Falta definir os pesos padrão da combinação e como tratar um jogador que entrou no meio da sessão sem histórico naquele jogo.
