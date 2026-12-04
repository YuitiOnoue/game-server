# Dedos na tela

> Requisitos: RF-13 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Sorteio genérico com os dedos de quem está na mesa: o app numera os dedos em ordem aleatória e a mesa decide para que usar o resultado.

## RF-13 — Dedos na tela
- RF-13.1 Item **"Dedos na tela"** no menu da sessão, que abre uma tela que aceita vários toques ao mesmo tempo.
- RF-13.2 Cada dedo apoiado ganha um círculo na tela.
- RF-13.3 Com **2 ou mais dedos** apoiados e **3 segundos sem mudança** (nenhum dedo entra nem sai), o app numera os dedos em ordem aleatória (1, 2, 3…). Cada número aparece no círculo do dedo.
- RF-13.4 A contagem dos 3 segundos é visível (ex.: um anel enchendo em volta dos dedos). Se um dedo entra ou sai antes do fim, a contagem recomeça.
- RF-13.5 Ao numerar, o aparelho vibra, se suportar.
- RF-13.6 O app não dá significado ao número: a mesa decide para que usar (quem começa, ordem, quem paga etc.).
- RF-13.7 Os números ficam na tela até **todos tirarem os dedos**. Depois a tela volta ao início para outra rodada.
- RF-13.8 O resultado **não** entra no histórico da sessão, já que os dedos não têm nome.
