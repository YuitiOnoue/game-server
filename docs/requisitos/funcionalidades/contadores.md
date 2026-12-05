# Contadores

> Requisitos: RF-12 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Contadores avulsos por jogador ou por time (ex.: vidas, moedas), separados do placar da partida.

## RF-12 — Contadores
- RF-12.1 Item **"Contadores"** no menu da sessão, independente da partida e do placar (RF-05).
- RF-12.2 O usuário cria **tipos de contador** (ex.: "Vidas", "Moedas"). Cada tipo tem nome, valor inicial e se é **por jogador** ou **por time** (times do último sorteio, RF-02).
- RF-12.3 Cada tipo gera um contador para cada jogador ou time existente no momento da criação, com botões **+** e **−** que andam de 1 em 1.
- RF-12.4 **Ajuste geral do tipo:** botões + e − que somam ou subtraem 1 de todos os contadores daquele tipo de uma vez.
- RF-12.5 **Zerar:** volta os contadores ao **valor inicial** do tipo. Há um botão de zerar em cada tipo e um **zerar global** para todos os tipos. Os dois pedem **confirmação** numa janela antes de agir.
- RF-12.6 Os contadores **podem ficar negativos**.
- RF-12.7 Jogador ou time que entra depois da criação do tipo **não ganha contador**. Para incluí-lo, o usuário recria o tipo.
- RF-12.8 Os contadores ficam salvos na sessão e voltam ao reabrir o app.
- RF-12.9 Editar o nome e excluir tipos. Excluir pede confirmação.
