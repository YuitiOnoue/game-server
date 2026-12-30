# Local secreto

> Prefixo: LOC · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo

Jogo de perguntas com segredo: todos recebem o mesmo **lugar**, menos o **espião**, que tenta descobrir o lugar pelas respostas sem se denunciar. No app, o Local secreto **é o [Impostor](impostor.md)** com outra configuração, e não um jogo separado: o "espião" é o impostor e o "lugar" é a palavra secreta. Pontos, placar, retomada e privacidade são os do Impostor.

## Requisitos

### LOC-09 — Preset "Local secreto"
- LOC-09.1 O Local secreto é um **preset de exemplo do Impostor** ([RF-10.9](../funcionalidades/presets.md#rf-10--presets--jogos-configurados)), na tela "Presets": dá para editar, duplicar e excluir, como os outros presets. Em "Nova partida", ele fica disponível a partir de **4 jogadores** (RF-10.13), porque usa a lista de palavras possíveis.
- LOC-09.2 Escolhido, a tela mostra a configuração do Impostor (IMP-01) já preenchida, que a mesa ainda pode mudar:
  - origem **"Dicionário"**, categoria **"Lugares"** (RF-08.10), com "Todas (aleatório)" disponível;
  - duração **"Dinâmica"** (IMP-01.10), 1 impostor;
  - impostor **sem dica** e **pode adivinhar**;
  - **mostrar as palavras possíveis** ligado (IMP-01.12): "Ver palavras possíveis" na rodada e palpite escolhido na lista;
  - votação **Aberta** na Partida offline e **Fechada** na Partida online (IMP-05.2, IMP-10.4) no preset de fábrica; a mesa pode mudar a escolha. Um preset salvo pelo usuário conserva a votação escolhida nos dois modos;
  - timer de **8 minutos**; pontos 1 (inocentes) e 2 (impostor).
- LOC-09.3 O botão **"Começar Local secreto"** começa a partida do Impostor com essa configuração, sem trocar a última configuração do Impostor (IMP-01.9). A partida, o "Continuar Impostor" e o placar são os do Impostor.
- LOC-09.4 Na Partida online, os convidados veem "Local secreto" e a descrição do jogo de perguntas sobre o lugar, em vez da do Impostor (RF-14.17).

A categoria "Lugares" do dicionário já vem com 100 lugares (RF-08.4), entre eles Padaria, Feira livre, Cachoeira, Aeroporto e Teatro.

### Requisitos descartados

Cobertos pelo Impostor com o preset LOC-09:

- LOC-01 Configuração própria da partida.
- LOC-02 Sorteio do lugar.
- LOC-03 Distribuição secreta.
- LOC-04 Rodada de perguntas.
- LOC-05 Votação.
- LOC-06 Fim de jogo e resultado.
- LOC-07 Pontuação própria na sessão.
- LOC-08 Retomada e privacidade.

## Fluxo de telas

```
[Nova partida] ──► preset "Local secreto" (4+ jogadores): configuração do Impostor já preenchida ──► "Começar Local secreto"
   ──► fluxo do Impostor (jogos/impostor.md): distribuição secreta, rodada com "Ver palavras possíveis",
       votação, palpite na lista, resultado
```

## Regras confirmadas

Decisões de Yuiti em 2026-12-06:
- O lugar é **sorteado pelo app**, sem mestre, e sai do dicionário de palavras (RF-08), categoria "Lugares", com a escolha de categoria e "Todas (aleatório)".
- Os 100 lugares da categoria "Lugares" são a base inicial, montada do zero, sem copiar a lista de nenhum jogo comercial.
- 1 espião por padrão, 2 a partir de 7 jogadores; mínimo de 4 jogadores.
- Cada jogador recebe **só o lugar**, sem função ou personagem.
- O espião pode adivinhar **a qualquer momento**, escolhendo o lugar numa lista, e o app confere sozinho.
- Votação aberta ou fechada, pontos 1 (inocentes) e 2 (espião). Duração "Dinâmica" (IMP-01.10), decidida em 2026-12-17.
- O Local secreto **não é um jogo novo**: é o Impostor com ajustes de configuração, guardados no preset "Local secreto" (2026-12-10: preset de exemplo editável, RF-10.9).

Decisão de Yuiti em 2026-12-30:
- O Local secreto de fábrica começa com votação aberta offline e fechada online. Presets personalizados mantêm a configuração salva, e o Impostor mantém seu padrão aberto.

Decisões da implementação (2026-12-06), a validar:
- O preset usa os textos do Impostor ("impostor", "palavra") na partida.
