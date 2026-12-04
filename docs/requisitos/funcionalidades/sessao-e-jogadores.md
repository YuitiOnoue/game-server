# Sessão e jogadores

> Fase: **1 (RF-01.3 e RF-01.8: Fase 2)** · Status: **Implementado (RF-01.8 na Fase 2)** · Requisitos: RF-01
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Criação, retomada, troca e arquivamento de sessões, e o gerenciamento dos jogadores de cada sessão.

## RF-01 — Sessão e jogadores · Fase 1
- RF-01.1 Criar uma sessão, com **nome opcional**. Se o nome ficar vazio, ela recebe a data e a hora de criação (ex.: "30/11/2026 20:15").
- RF-01.2 Adicionar, editar, remover e reordenar jogadores digitando nomes.
- RF-01.3 *(Fase 2)* Iniciar uma ou mais partidas dentro da sessão.
- RF-01.4 Não há cadastro/perfil persistente de jogador.
- RF-01.5 A sessão é **encerrada manualmente** pelo usuário. Até lá ela fica aberta e pode ser retomada (inclusive em outro dia).
  - Ao encerrar, a sessão é **arquivada**: fica disponível **apenas para consulta** e **não pode ser reaberta**.
  - **Excluir** só é possível para sessões arquivadas (fluxo: aberta → arquivada → excluída).
- RF-01.6 **Retomada automática:** o estado da sessão é salvo continuamente. Se o app for fechado ou morto pelo sistema, tudo volta exatamente de onde parou.
  - Fase 1: jogadores, último sorteio de times, dados personalizados, seleção atual da tela de dados e histórico de jogadas.
  - Fases seguintes: partida em andamento (vez, timer, placar, funções distribuídas, palavras já sorteadas).
- RF-01.7 Jogadores podem ser **adicionados ou removidos a qualquer momento** pelo menu principal. Se um jogador removido estava no último sorteio, ele **apenas sai do time**; o restante do sorteio é mantido. A partir da Fase 2, isso vale também durante uma partida (ex.: alguém chegou ou foi embora), e a ordem de turnos e o placar se ajustam.
- RF-01.8 *(Fase 2)* **Resumo ao encerrar a sessão:** tela com o resultado de cada partida, vencedores por jogo e placar geral da sessão. Esse resumo não gera estatística persistente por jogador (ver RF-09.2).
- RF-01.9 **Mínimo de 1 jogador** por sessão (uso solo de utilitários como cara ou coroa e dados).
- RF-01.10 **Nomes de jogadores não podem se repetir** dentro da sessão.
- RF-01.11 **Múltiplas sessões:** podem existir várias sessões abertas, mas só uma fica **ativa** por vez. O usuário troca a sessão ativa por uma lista de sessões abertas. A lista **sempre é exibida**, mesmo quando há apenas uma sessão aberta.
