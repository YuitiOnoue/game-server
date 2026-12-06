# Sessão e jogadores

> Requisitos: RF-01 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Criação, retomada, troca e arquivamento de sessões, e o gerenciamento dos jogadores de cada sessão.

## RF-01 — Sessão e jogadores
- RF-01.1 Criar uma sessão, com **nome opcional**. Se o nome ficar vazio, ela recebe a data e a hora de criação (ex.: "30/11/2026 20:15").
- RF-01.2 Adicionar, editar, remover e reordenar jogadores digitando nomes.
- RF-01.3 Iniciar uma ou mais partidas dentro da sessão.
- RF-01.4 Não há cadastro/perfil persistente de jogador.
- RF-01.5 A sessão é **encerrada manualmente** pelo usuário. Até lá ela fica aberta e pode ser retomada (inclusive em outro dia).
  - Ao encerrar, a sessão é **arquivada**: fica disponível **apenas para consulta** e **não pode ser reaberta**.
  - **Excluir** só é possível para sessões arquivadas (fluxo: aberta → arquivada → excluída).
- RF-01.6 **Retomada automática:** o estado da sessão é salvo continuamente. Se o app for fechado ou morto pelo sistema, tudo volta exatamente de onde parou.
  - Vale para tudo o que a sessão guarda: jogadores, último sorteio de times, dados personalizados, seleção atual da tela de dados, histórico de jogadas e partida em andamento (vez, placar e, quando existirem, timer, funções distribuídas e palavras já sorteadas).
- RF-01.7 Jogadores podem ser **adicionados ou removidos a qualquer momento** pelo menu principal. Se um jogador removido estava no último sorteio, ele **apenas sai do time**; o restante do sorteio é mantido. Isso vale também durante uma partida (ex.: alguém chegou ou foi embora), e a ordem de turnos e o placar se ajustam.
- RF-01.8 **Resumo ao encerrar a sessão:** tela com o resultado de cada partida, vencedores por jogo e placar geral da sessão. Esse resumo não gera estatística persistente por jogador (ver RF-09.2).
- RF-01.9 **Mínimo de 1 jogador** por sessão (uso solo de utilitários como cara ou coroa e dados).
- RF-01.10 **Nomes de jogadores não podem se repetir** dentro da sessão.
- RF-01.11 **Múltiplas sessões:** podem existir várias sessões abertas, mas só uma fica **ativa** por vez. O usuário troca a sessão ativa por uma lista de sessões abertas. A lista **sempre é exibida**, mesmo quando há apenas uma sessão aberta.
- RF-01.13 **Menu da sessão em abas:** três abas fixas embaixo da tela, cada uma com ícone e nome; a escolhida fica em azul, com um traço azul em cima. O menu abre na aba **Jogar**. A aba escolhida continua ao voltar de outra tela.
  - **Jogar:** card de jogadores, último sorteio (RF-02.9), "Nova partida" ou "Continuar partida", "Sortear times" e os jogos prontos (ex.: Impostor).
  - **Ferramentas:** "Dados e moeda", "Roleta", "Timer", "Contadores", "Dedos na tela" e "Histórico de jogadas" (RF-06.11).
  - **Sessão:** "Jogadores", "Trocar sessão" e "Encerrar sessão".

## Regras confirmadas

- 2026-12-06 (Yuiti): o menu da sessão estava poluído; escolheu as abas embaixo (RF-01.13) em vez de submenu ou seções na mesma tela.
