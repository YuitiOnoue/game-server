# Funções secretas

> Requisitos: RF-07 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Distribuição aleatória de funções que cada jogador vê em segredo, no modo passa e repassa ou, com a [sala online](modo-online.md) aberta, no próprio celular. Serve para jogos como Lobisomem, em que o app só entrega os papéis e o grupo conduz o jogo.

## RF-07 — Funções secretas
- RF-07.1 O usuário cria as funções e as quantidades na hora (ex.: "2 Lobisomens, 1 Vidente, resto Aldeão"). A **"Função dos demais jogadores"** vai para quem não recebeu nenhuma das outras, e a tela mostra quantos são. O app não distribui com função sem nome, nomes repetidos, mais funções que jogadores ou resto sem função.
- RF-07.2 Começa pela Partida offline ou pela online (RF-10.14). O app distribui as funções aleatoriamente entre os jogadores da sessão, a partir de 2.
- RF-07.3 Revelação no **modo passa e repassa**: tela de "passe para X", o jogador **segura para ver a função** e **desliza para passar**, sem que os outros vejam. Soltar o cartão, minimizar o app ou sair da tela esconde a função, e deslizar só funciona depois de ver. Depois que a pessoa segura o cartão, o topo mostra **"Só você olha"** no lugar de "Passe o celular para" *(2026-12-24)*.
- RF-07.4 **Listas salvas:** "Salvar lista" guarda as funções e quantidades com um nome, para usar em qualquer sessão. Um nome que já existe atualiza a lista dele. Tocar numa lista preenche a tela, e "Excluir lista" apaga a que está marcada.
- RF-07.5 Depois que todos viram, quem esqueceu toca no próprio nome e vê de novo, com o mesmo "passe para X". A distribuição fica salva na sessão (RF-01.6), e a aba Jogar e as duas partidas mostram **"Continuar Funções secretas"**.
- RF-07.6 **"Mostrar todas"** pede confirmação e mostra a função de cada jogador, para o fim do jogo.
- RF-07.7 "Encerrar", ícone no topo, pede confirmação e descarta a distribuição. As funções e quantidades ficam preenchidas para a próxima.
- RF-07.8 **Modo online:** começada pela Partida online (RF-10.14), a distribuição é a mesma, conduzida no celular do host. Pela Partida offline, ela fica só no celular do host (RF-14.16).
  - **No próprio celular:** cada jogador com aparelho na sala recebe só a própria função (RF-14.8) e segura para ver, em qualquer ordem. Ao soltar o cartão, a função conta como vista. Quem esqueceu segura de novo, sem chamar o host, enquanto a distribuição durar.
  - **No celular do host:** o host vê a própria função, passa o celular por quem não tem aparelho (RF-14.5) e então vê **"2 de 5 já viram"** e quem falta, nunca as funções. Se alguém caiu, **"Mostrar neste celular"** passa este celular por todos os que faltam. Em "Todos já viram", só abre de novo ali a função do host e a de quem não está com o aparelho conectado.
  - **Fim do jogo:** "Mostrar todas" e "Encerrar" ficam no host. Ao mostrar todas, elas aparecem também nos aparelhos. Ao encerrar, os aparelhos voltam para a espera.
  - **Um jogo online por vez (FRA-01.4):** com o Impostor, Adivinhe a frase, Meu top 5, Quem sou eu?, Stop, Palavra proibida ou Mímica em andamento na sala, as Funções secretas seguem só no celular do host, e voltam aos aparelhos quando o outro jogo acaba. Com uma distribuição em andamento, a Campainha fica só no celular do host (RF-19.5).

## Fluxo de telas

A tela segue o T2 do [guia de interface](../../interface.md) na configuração (ação principal "Distribuir") e o T4 depois de distribuir.

```
[Menu principal] ──► "Partida offline" ou "Partida online" ──► "Funções secretas": listas salvas, funções e resto ──► "Distribuir"
   ──► "Passe o celular" ──► segure para ver ──► "Deslize para passar" (um por jogador)
   ──► com a sala online: [Cada um vê a função no próprio celular] ──► "Mostrar neste celular" ──► "Passe o celular"
   ──► [Todos já viram] ├─ tocar num nome ──► "Passe o celular" ──► segure para ver ──► "Deslize para voltar"
                        ├─ "Encerrar" ──► [Funções secretas]
                        └─ "Mostrar todas" ──► [Funções de todos] ──► "Distribuir de novo" / "Voltar ao menu"
```

## Itens em aberto

1. Confirmar com o Yuiti: listas próprias em vez de guardar as funções no preset da partida (RF-07.4), já que as funções secretas não usam placar nem turnos.
2. Confirmar com o Yuiti as escolhas do modo online (RF-07.8): a função conta como vista ao soltar o cartão, sem deslizar; e um jogo online que comece no meio da distribuição fica com os aparelhos até acabar.
