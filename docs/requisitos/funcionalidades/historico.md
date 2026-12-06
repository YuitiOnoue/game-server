# Histórico de partidas

> Requisitos: RF-09 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Registro das partidas jogadas em todas as sessões, sem estatísticas por jogador.

## RF-09 — Histórico de partidas
- RF-09.1 **Uma linha por partida encerrada**, com data e hora, jogo, participantes e resultado.
  - Entram as partidas de placar (com a colocação final, RF-05.9), o Impostor (lado vencedor, motivo, impostores e palavra), a Fodinha (RF-09.4) e os resultados de jogo fora do app (RF-02.10, com os times).
  - Partida sem nome de jogo aparece como **"Partida livre"**. Partidas em andamento ou canceladas não entram.
  - Quem saiu da sessão continua com o nome que tinha na partida.
- RF-09.2 **Sem** estatísticas persistentes por jogador, já que não há perfil.
- RF-09.3 **Onde fica:**
  - **Tela inicial, "Histórico de partidas":** partidas de todas as sessões, abertas e arquivadas, da mais recente para a mais antiga, com o nome da sessão em cada uma.
  - **Aba Sessão, "Partidas da sessão":** a mesma lista, só com as partidas da sessão atual.
  - Com mais de um jogo na lista, um filtro **"Jogo"** (Todos ou um jogo) fica no topo.
- RF-09.4 **Fodinha:** ao encerrar (FOD-06.2), as vidas finais de quem está na tela vão para o histórico. Quem ficou com mais vidas vence (empatados dividem a posição), e a linha mostra a colocação por vidas e quantas rodadas foram fechadas. Uma Fodinha encerrada sem nenhuma rodada fechada e sem nenhum − ou + não entra.
- RF-09.5 Excluir uma sessão arquivada (RF-01.5) tira as partidas dela do histórico.

## Fluxo de telas

```
[Tela inicial] ──► "Histórico de partidas" ──► [Histórico] (todas as sessões, filtro "Jogo")
[Menu principal] ──► aba "Sessão" ──► "Partidas da sessão" ──► [Histórico] (só a sessão atual)
```

## Regras confirmadas

Decisões da implementação (2026-12-06), a validar com o Yuiti:
- O histórico fica na tela inicial e na aba Sessão (RF-09.3).
- A Fodinha passa a ir para o histórico, mas continua fora do placar, da colocação, do ranking e do resumo da sessão (RF-09.4).
