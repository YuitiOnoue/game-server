# Histórico de partidas

> Requisitos: RF-09 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Registro das partidas jogadas na sessão.

## RF-09 — Histórico de partidas
- RF-09.1 **Uma linha por partida encerrada**, com data e hora, jogo, participantes e resultado.
  - Entram as partidas de placar (com a colocação final, RF-05.9), o Impostor (lado vencedor, motivo, impostores e palavra), a Fodinha (RF-09.4), Adivinhe a frase (RF-09.5), Quem é mais provável? (QMP-05), o Quem sou eu? (RF-09.6) e os resultados de jogo fora do app (RF-02.10, com os times).
  - Partida encerrada sem vencedor (RF-05.11), inclusive o Impostor encerrado pelo "Encerrar partida", aparece como **"Sem vencedor (interrompida)"**, com o placar ou as vidas de quando parou.
  - Partida sem nome de jogo aparece como **"Partida livre"**. Partidas em andamento não entram.
  - Quem saiu da sessão continua com o nome que tinha na partida.
- RF-09.2 O histórico não mostra estatísticas por jogador: elas ficam no [perfil](perfis.md) de cada um (RF-18.6).
- RF-09.3 **Onde fica:** só dentro da sessão, no botão **"Histórico de partidas"** da aba Sessão. Mostra as partidas da sessão atual, da mais recente para a mais antiga. Com mais de um jogo na lista, um filtro **"Jogo"** (Todos ou um jogo) fica no topo. Com alguma partida do Impostor, o topo também tem a linha **"Placar do Impostor"** (IMP-07.2). Sessões arquivadas continuam com o resumo (RF-01.8).
- RF-09.4 **Fodinha:** ao encerrar (FOD-06.2), as vidas finais de quem está na tela vão para o histórico. Quem ficou com mais vidas vence (empatados dividem a posição), e a linha mostra a colocação por vidas e quantas rodadas foram fechadas. Uma Fodinha encerrada sem nenhuma rodada fechada e sem nenhum − ou + não entra, a não ser por "Encerrar sem vencedor" (RF-05.11).
- RF-09.5 **Adivinhe a frase:** a linha mostra quantas frases foram adivinhadas, o acerto mais rápido e quem jogou. Tocar nela abre **"Pérolas da partida"** (FRA-05). Não conta para o ranking nem para o resumo da sessão.
- RF-09.6 **Quem sou eu?:** o jogo que chega ao fim entra com o vencedor, a colocação e o personagem de cada um, como "1º Ana (Batman)"; quem não acertou aparece no fim, sem posição (QSE-05.4). Encerrado no meio, não entra (QSE-06.3).
- As rodadas concluídas de [Ordem Secreta](../jogos/ordem-secreta.md#ord-04--resultado-retomada-e-encerramento) também entram no histórico (ORD-04.1).

## Fluxo de telas

```
[Menu principal] ──► aba "Sessão" ──► "Histórico de partidas" ──► [Histórico] (partidas da sessão, filtro "Jogo")
   ├─ com partida do Impostor: "Placar do Impostor" ──► [Placar do Impostor]
   ├─ partida de Adivinhe a frase ──► [Pérolas da partida]
   └─ partida de Quem é mais provável? ──► [Resultado]
```

## Regras confirmadas

- 2026-12-06 (Yuiti): o histórico fica só dentro da sessão, na aba Sessão, e não na tela inicial (RF-09.3).

Decisão da implementação (2026-12-06), a validar com o Yuiti:
- A Fodinha passa a ir para o histórico, mas continua fora do placar, da colocação, do ranking e do resumo da sessão (RF-09.4).
