# Funções secretas

> Requisitos: RF-07 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Distribuição aleatória de funções que cada jogador vê em segredo, no modo passa e repassa. Serve para jogos como Lobisomem, em que o app só entrega os papéis e o grupo conduz o jogo.

## RF-07 — Funções secretas
- RF-07.1 O usuário cria as funções e as quantidades na hora (ex.: "2 Lobisomens, 1 Vidente, resto Aldeão"). A **"Função do resto"** vai para quem não recebeu nenhuma das outras, e a tela mostra quantos são. O app não distribui com função sem nome, nomes repetidos, mais funções que jogadores ou resto sem função.
- RF-07.2 Começa pela Partida offline (RF-10.14). O app distribui as funções aleatoriamente entre os jogadores da sessão, a partir de 2.
- RF-07.3 Revelação no **modo passa e repassa**: tela de "passe para X", o jogador **segura para ver a função** e **desliza para passar**, sem que os outros vejam. Soltar o cartão, minimizar o app ou sair da tela esconde a função, e deslizar só funciona depois de ver.
- RF-07.4 **Listas salvas:** "Salvar lista" guarda as funções e quantidades com um nome, para usar em qualquer sessão. Um nome que já existe atualiza a lista dele. Tocar numa lista preenche a tela, e "Excluir lista" apaga a que está marcada.
- RF-07.5 Depois que todos viram, quem esqueceu toca no próprio nome e vê de novo, com o mesmo "passe para X". A distribuição fica salva na sessão (RF-01.6), e a aba Jogar e a Partida offline mostram **"Continuar Funções secretas"**.
- RF-07.6 **"Mostrar todas"** pede confirmação e mostra a função de cada jogador, para o fim do jogo.
- RF-07.7 "Encerrar", ícone no topo, pede confirmação e descarta a distribuição. As funções e quantidades ficam preenchidas para a próxima.

## Fluxo de telas

A tela segue o T2 do [guia de interface](../../interface.md) na configuração (ação principal "Distribuir") e o T4 depois de distribuir.

```
[Menu principal] ──► "Partida offline" ──► "Funções secretas": listas salvas, funções e resto ──► "Distribuir"
   ──► "Passe o celular" ──► segure para ver ──► "Deslize para passar" (um por jogador)
   ──► [Todos já viram] ├─ tocar num nome ──► "Passe o celular" ──► segure para ver ──► "Deslize para voltar"
                        ├─ "Encerrar" ──► [Funções secretas]
                        └─ "Mostrar todas" ──► [Funções de todos] ──► "Distribuir de novo" / "Voltar ao menu"
```

## Itens em aberto

1. Confirmar com o Yuiti: listas próprias em vez de guardar as funções no preset da partida (RF-07.4), já que as funções secretas não usam placar nem turnos.
2. Mostrar a função no celular de cada jogador, com a sala online (RF-14).
