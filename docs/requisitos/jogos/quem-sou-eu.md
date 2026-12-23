# Quem sou eu?

> Prefixo: QSE · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-01 (jogadores da sessão), RF-08 (dicionário), RF-04 (timer), RF-11 (desfazer)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo do jogo

Cada jogador recebe um personagem que todos veem, menos ele. Na sua vez, ele faz perguntas de sim ou não para descobrir quem é. Quem acerta sai da roda; a ordem de acerto vira a colocação final, e o último perde.

- Roda no passa e repassa, **100% offline** (RNF-01), com os jogadores da **sessão ativa**, na ordem da tela Jogadores.
- Abre pela aba Jogar do menu da sessão, numa tela própria (template T4 do [guia de interface](../../interface.md)), fora da Nova partida e dos presets.

## Requisitos

### QSE-01 — Começar o jogo
- QSE-01.1 A aba Jogar mostra **"Quem sou eu?"** com 2 ou mais jogadores. Com um jogo em andamento, o botão vira **"Continuar Quem sou eu?"** e volta para ele.
- QSE-01.2 Antes de começar, o grupo escolhe de onde vêm os personagens: **"Do dicionário"** (padrão) ou **"Os jogadores escrevem"** (QSE-02).
- QSE-01.3 Do dicionário, o app sorteia um personagem diferente para cada jogador, de uma categoria à escolha; a sugerida é **"Personagens"**, da lista inicial ([RF-08.4](../funcionalidades/palavras.md)). Os sorteados ficam marcados na sessão e só voltam quando os novos acabarem, como no RF-08.3. Se os inéditos acabarem durante a distribuição, os sorteios restantes contam para o novo ciclo da categoria. Um personagem só aparece uma vez por partida. Se a categoria tiver menos palavras diferentes que jogadores, o jogo não começa e a tela avisa.
- QSE-01.4 **"Timer por vez"** opcional: sem timer (padrão), 30 s, 1 min ou 2 min. O timer espera "Começar" (RF-04.15), recomeça a cada vez e, ao zerar, só vibra e mostra "Tempo esgotado!": a vez não passa sozinha.

### QSE-02 — Personagens escritos pelos jogadores
- QSE-02.1 Cada jogador escreve, em segredo, o personagem do **seguinte** na roda; o último escreve o do primeiro.
- QSE-02.2 Para cada um, o app mostra "Passe o celular" (deslizar para revelar) com o aviso "<seguinte>, não olhe!", depois o campo **"Personagem de <seguinte>"** e **"Salvar personagem"**. Depois do último, começa a distribuição.

### QSE-03 — Distribuição
- QSE-03.1 O celular mostra para a mesa, na ordem da roda, **"<nome>, não olhe!"** e, ao tocar em **"Mostrar personagem"**, o personagem dele.
- QSE-03.2 **"Próximo"** passa para o seguinte; no último, **"Começar o jogo"** dá a vez ao primeiro da roda.

### QSE-04 — A vez
- QSE-04.1 No topo, **"Vez de <nome>"** em letra grande. Abaixo, os personagens de quem ainda está na roda, com o de quem está na vez escondido ("???"), e os que já acertaram, na ordem de acerto.
- QSE-04.2 Sem limite de perguntas. Resposta "não" passa a vez: **"Não, passar a vez"**, no rodapé.
- QSE-04.3 O palpite é confirmado pelo grupo: **"Errou"** passa a vez.
- QSE-04.4 **"Acertou"** tira o jogador da roda e passa a vez ao seguinte que ainda não acertou.
- QSE-04.5 O alerta do timer da vez só vibra, como na rodada de dicas do Impostor.

### QSE-05 — Fim
- QSE-05.1 Quando sobra um só jogador, o jogo acaba: a **colocação final** é a ordem de acerto, e quem sobrou fica em último e **perde** (faixa verde "<nome> perdeu! Era <personagem>.").
- QSE-05.2 **"Jogar de novo"** volta para a escolha dos personagens; **"Voltar ao menu"** encerra e volta ao menu da sessão.

### QSE-06 — Salvar, desfazer e encerrar
- QSE-06.1 O jogo em andamento fica salvo na sessão e volta igual ao reabrir o app (RF-01.6), inclusive na escrita e na distribuição. Os jogadores e os nomes ficam como estavam ao começar.
- QSE-06.2 **"Desfazer"** volta a última jogada (personagem escrito, próximo da distribuição, passar a vez, acertou), um nível só, como no RF-11.2.
- QSE-06.3 **"Encerrar"**, ícone no topo, pede confirmação e tira o jogo da sessão, sem colocação.

## Fluxo de telas

```
[Menu principal] aba Jogar ──► "Quem sou eu?" ──► [Quem sou eu?] personagens (dicionário ou jogadores) e timer ──► "Começar Quem sou eu?"
   ├─ jogadores escrevem: "Passe o celular" ──► "Personagem de <seguinte>" ──► "Salvar personagem" (um por jogador)
   └─ distribuição: "<nome>, não olhe!" ──► "Mostrar personagem" ──► "Próximo" / "Começar o jogo"
[Quem sou eu?] vez: personagens dos outros, timer opcional
   ├─ "Acertou" / "Errou" / "Não, passar a vez"
   ├─ "Desfazer" (rodapé) e "Encerrar" (ícone no topo)
   └─ sobra um ──► colocação final ──► "Jogar de novo" / "Voltar ao menu"
```

## Regras confirmadas

- 2026-12-17 (Yuiti). O jogo segue a proposta da issue #115 e fica numa tela própria, aberta pela aba Jogar, fora da Nova partida e dos presets.

## Itens em aberto

1. Levar o resultado para o histórico de partidas (RF-09) e para o ranking.
2. Começar pela Nova partida e por preset, como o Impostor e a Fodinha.
3. "Quem sou eu?" no modo online (issue #116).
