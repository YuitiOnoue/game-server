# Timer

> Requisitos: RF-04 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Tempo por turno ou tempo total por jogador (relógio de xadrez), com alertas.

## RF-04 — Timer
- RF-04.1 Modo **tempo fixo por turno**.
- RF-04.2 Modo **tempo total por jogador** (estilo relógio de xadrez).
- RF-04.3 Alerta ao terminar: **som** e/ou **vibração**, ambos configuráveis.
- RF-04.4 Pausar, retomar e reiniciar.
- RF-04.5 Duração configurável.
- RF-04.6 **Comportamento ao zerar o tempo por turno na partida:** só alertar, ou alertar e passar a vez automaticamente. Configurado em "Nova partida" e, quando existirem, nos presets (RF-10).
- RF-04.7 No modo relógio de xadrez, quando o tempo total de um jogador acaba, o app **apenas avisa**, sem eliminar nem penalizar.
- RF-04.8 Item **"Timer"** no menu da sessão, com os modos por turno e relógio de xadrez. A configuração e o tempo ficam salvos na sessão.
- RF-04.9 **Timer por turno na partida:** opção em "Nova partida". A contagem recomeça a cada vez, depois da tela "Passe o celular" (RF-03.6).

## Regras confirmadas

- 2026-12-05 (Yuiti): o timer fica no menu da sessão e também como opção em "Nova partida" (RF-04.8, RF-04.9). Enquanto não há presets, o comportamento ao zerar (RF-04.6) é escolhido na tela de configuração.
- 2026-12-05 (Yuiti): o alerta é vibração mais um bipe, e cada um pode ser desligado (RF-04.3). No Impostor o alerta continua só com vibração (ver [impostor.md](../jogos/impostor.md#regras-confirmadas)).
- 2026-12-05 (Yuiti): no relógio de xadrez, os jogadores seguem a ordem da tela Jogadores e um botão grande "Próximo" passa a vez (RF-04.2).

Decisões da implementação (2026-12-05), a validar:
- Duração de 10 s a 60 min. O + e o − andam de 10 s até 1 min, de 30 s até 10 min e de 1 min depois disso (RF-04.5).
- O relógio de xadrez tem o mesmo tempo para todos e é montado com os jogadores do momento em que começa. Quem entra depois só participa num "Novo relógio".
- Sair da tela Timer ou minimizar o app pausa o relógio de xadrez; ao voltar ele está pausado de onde parou. No modo por turno, o tempo também volta pausado.
- O relógio de xadrez só começa a contar ao tocar em "Iniciar"; "Próximo" sempre deixa o relógio correndo.
- Na partida, o timer por turno recomeça do zero ao sair e voltar para a tela da partida.

## Fluxo de telas

```
[Menu da sessão] ──► "Timer" ──► [Timer]
   ├─ Por turno: duração, vibrar, bipe ──► "Iniciar" ──► contagem (Pausar / Retomar / Reiniciar)
   └─ Relógio de xadrez: duração, vibrar, bipe ──► "Começar relógio" ──► [Relógio]
        (vez de quem, tempo grande, "Iniciar"/"Próximo", lista com o tempo de cada um, Pausar, "Novo relógio")

[Nova partida] ──► "Usar timer por turno" (duração, só avisar / avisar e passar a vez, vibrar, bipe) ──► [Partida] com a contagem no card da vez
```
