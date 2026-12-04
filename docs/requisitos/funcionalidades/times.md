# Divisão de times

> Fase: **1 (RF-02.3: Fase 4)** · Status: **Implementado, exceto o modo ranqueado (RF-02.3)** · Requisitos: RF-02
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Sorteio de times nos modos aleatório, manual e (futuramente) ranqueado, com restrições de formação.

## RF-02 — Divisão de times · Fase 1
- RF-02.1 Modo **aleatório**.
- RF-02.2 Modo **manual** (usuário arrasta/atribui jogadores aos times).
- RF-02.3 *(Fase 4)* Modo **ranqueado**: equilibra os times com base nos resultados das partidas anteriores **da mesma sessão**.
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

## Itens em aberto

- **Ranqueamento.** Critérios definidos (RF-02.3.1). Falta definir os pesos padrão da combinação e como tratar um jogador que entrou no meio da sessão sem histórico naquele jogo.
