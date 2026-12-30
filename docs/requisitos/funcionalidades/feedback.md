# Enviar feedback

> Requisitos: RF-20 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Quem usa o app manda uma ideia, um problema ou uma opinião para quem o faz, sem sair do app.

## RF-20 — Enviar feedback

- RF-20.1 **Entrada:** botão "Enviar feedback" em **Ajustes**.
- RF-20.2 **Tela** (template T3 do [guia de interface](../../interface.md)): a mensagem, em texto livre de até 2.000 caracteres, e um contato opcional, de até 100 caracteres, para quem quer resposta. "Enviar" fica apagado sem mensagem. Depois do envio, a tela agradece e leva à tela inicial.
- RF-20.3 **Sem conseguir enviar:** a tela avisa e mantém o texto para tentar de novo. A mensagem não fica guardada no aparelho: sair da tela pede confirmação e descarta o texto.
- RF-20.4 **O que vai:** a mensagem e o contato, como foram escritos, a versão do app, a plataforma e o sistema ou navegador. Nada das sessões vai junto, e o endereço de rede não é guardado (só o código do limite diário, RF-20.6). A tela diz isso antes do envio.
- RF-20.5 **Lista:** fica em `/api/feedback`, no Worker da versão web, com a mesma senha da lista de erros ([README](../../../README.md#erros-do-app)), da mensagem mais nova para a mais antiga, com "Apagar" em cada uma. Uma mensagem some depois de 180 dias, ou antes, se houver mais de 500.
- RF-20.6 **Contra spam:** as mesmas proteções do registro de erros (RNF-13): formato exato, até 16 KB, sem envios de outros sites e o mesmo limite de pedidos por minuto. Por dia, são até 10 mensagens por rede (quem está no mesmo Wi-Fi divide as 10) e 50 somando todo mundo; passou disso, a tela pede para tentar mais tarde. Para contar por rede, o Worker guarda só um código embaralhado do endereço, que muda a cada dia e é apagado no dia seguinte.

## Regras confirmadas

- Entrada pelos Ajustes *(decidido em 2026-12-29)*.
- Texto livre e contato opcional *(decidido em 2026-12-24)*.
- Até 10 mensagens por dia por rede, para uma pessoa sozinha não gastar o limite de todos *(decidido em 2026-12-24)*.
