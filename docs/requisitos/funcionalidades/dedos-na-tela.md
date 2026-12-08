# Dedos na tela

> Requisitos: RF-13 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Sorteio genérico com os dedos de quem está na mesa: o app numera os dedos em ordem aleatória e a mesa decide para que usar o resultado.

## RF-13 — Dedos na tela
- RF-13.1 Item **"Dedos na tela"** no menu da sessão, que abre uma tela que aceita vários toques ao mesmo tempo.
- RF-13.2 Cada dedo apoiado ganha um círculo na tela, centrado exatamente onde o dedo está, em qualquer ponto da tela (inclusive perto das bordas).
- RF-13.3 Com **2 ou mais dedos** apoiados e **3 segundos sem mudança** (nenhum dedo entra nem sai), o app numera os dedos em ordem aleatória (1, 2, 3…). Cada número aparece no círculo do dedo.
- RF-13.4 A contagem dos 3 segundos é visível (ex.: um anel enchendo em volta dos dedos). Se um dedo entra ou sai antes do fim, a contagem recomeça.
- RF-13.5 Ao numerar, o aparelho vibra, se suportar.
- RF-13.6 O app não dá significado ao número: a mesa decide para que usar (quem começa, ordem, quem paga etc.).
- RF-13.7 O resultado fica **travado** na tela, mesmo depois que todos tiram os dedos, até alguém tocar em **"Jogar de novo"**. Aí a tela volta ao início para outra rodada.
- RF-13.8 O resultado **não** entra no histórico da sessão, já que os dedos não têm nome.
- RF-13.9 A tela tem duas áreas fixas e separadas: no topo, a das mensagens (texto, barra da contagem e botão "Jogar de novo"); abaixo, a área delimitada para apoiar os dedos. Nada da área de mensagens cobre os círculos, e a área dos dedos não muda de tamanho nem de lugar entre as fases.
- RF-13.10 Na versão web (RF-15), apoiar e mexer os dedos na área não dá zoom, não rola a página e não seleciona texto.

## Regras confirmadas

Decisões da implementação (2026-12-05), a validar:
- A contagem dos 3 segundos (RF-13.4) é uma barra que enche no topo da tela, com "Segurem… 3, 2, 1", e os círculos crescem um pouco enquanto ela corre.
- Cada dedo ganha uma cor. Ao numerar, o círculo fica cheio com o número em branco.
- Depois de numerar, toques na área são ignorados e os círculos ficam onde estavam (RF-13.7). O botão "Jogar de novo" aparece no topo, no lugar da barra.

Pedido do Yuiti (2026-12-08): no navegador do celular, mexer os dedos dava zoom na página (RF-13.10).

Decidido com o Yuiti (2026-12-06): área fixa para os dedos, separada da área das mensagens, porque com o botão sobreposto um círculo ficava escondido atrás dele (RF-13.9).

Decidido com o Yuiti (2026-12-05): o resultado não some quando os dedos saem, porque não dava tempo de conferir os números; nova rodada só pelo botão "Jogar de novo" (RF-13.7).
