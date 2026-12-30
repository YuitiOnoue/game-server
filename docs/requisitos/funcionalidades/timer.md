# Timer

> Requisitos: RF-04 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Tempo por turno, tempo total por jogador ou por time, ou relógio de xadrez de dois lados, com alertas.

## RF-04 — Timer
- RF-04.1 Modo **tempo fixo por turno**.
- RF-04.2 Modo **por jogador**: tempo total para cada jogador da sessão, um botão grande "Próximo" passa a vez.
- RF-04.3 Alerta ao terminar: **som** e/ou **vibração**, ambos configuráveis.
- RF-04.4 Pausar, retomar e reiniciar.
- RF-04.5 Duração configurável.
- RF-04.6 **Comportamento ao zerar o tempo por turno na partida:** só alertar, ou alertar e passar a vez automaticamente. Se um diálogo estiver aberto, o alerta toca na hora e a passagem aguarda o fechamento do diálogo. Se o grupo já estiver passando a vez, o timer não pede outra passagem. Configurado em "Nova partida" e nos presets (RF-10.2).
- RF-04.7 No modo por jogador, quando o tempo de um jogador acaba, o app **apenas avisa**, sem eliminar nem penalizar.
- RF-04.8 Item **"Timer"** no menu da sessão, com os modos por turno, por jogador, por time e relógio de xadrez. A configuração e o tempo ficam salvos na sessão.
- RF-04.9 **Timer por turno na partida:** opção em "Nova partida". A cada vez, depois da tela "Passe o celular" (RF-03.6), o timer volta ao tempo cheio e espera "Começar" (RF-04.15).
- RF-04.10 Modo **relógio de xadrez**: dois lados, sem nomes. A tela fica dividida em dois botões grandes com o tempo de cada lado; o de cima fica de cabeça para baixo, virado para o adversário. Tocar no seu lado passa a vez. Antes de começar, o primeiro toque inicia o tempo do outro lado (quem joga de pretas aperta primeiro).
- RF-04.11 Opções do modo por jogador: **ordem dos jogadores** ("Ordem da lista" ou "Sortear", sorteada ao começar o relógio) e **"Reiniciar o tempo a cada vez"** (quem passa volta ao tempo inicial).
- RF-04.12 Ritmo do relógio de xadrez: **tempo de cada lado** (1 a 180 min) e **incremento** por lance (0 a 60 s, somado a quem acabou de jogar, estilo Fischer). Atalhos com os ritmos mais jogados: 1 \| 0, 2 \| 1, 3 \| 0, 3 \| 2, 5 \| 0, 5 \| 3, 10 \| 0, 10 \| 5, 15 \| 10 e 30 \| 0 (minutos \| segundos de incremento).
- RF-04.13 No relógio de xadrez, quando o tempo de um lado acaba, o relógio **para**, o lado fica vermelho com "Tempo esgotado" e toca o alerta (RF-04.3). Abaixo de 10 s o tempo aparece com décimos.
- RF-04.14 **Voltar do relógio de xadrez** leva para a configuração do timer: pelo botão "Voltar" entre os dois lados, pela seta do topo ou pelo voltar do Android. Antes do primeiro toque volta direto; depois, pede confirmação, porque o tempo dos dois lados é descartado. Um toque e a confirmação bastam.
- RF-04.15 **Timer por turno espera "Começar":** na partida (RF-04.9), no Timer da sessão e na rodada do Impostor (IMP-04.2), a contagem começa parada, com o botão "Começar". O mesmo botão, o principal do timer, vira "Pausar" com o tempo correndo e "Retomar" com o tempo pausado. "Reiniciar", menor e em âmbar (RNF-11), só aparece com o tempo pausado ou esgotado; esgotado, é o único botão. Vale para todo jogo que usa este timer. No Quem sou eu?, só a primeira vez espera; as seguintes já começam ao passar a vez (QSE-04.10). Na partida, a cada vez nova o timer volta parado no tempo cheio. Abrir outra tela por cima da partida (Ajustes, um atalho) **pausa** o timer, que não passa a vez fora da partida; ao voltar, ele continua pausado de onde parou, com "Retomar". Se a duração mudou em Ajustes, volta parado no tempo cheio novo.
- RF-04.16 Modo **por time**: tempo total para cada time do **último sorteio da sessão** (RF-02.9), na mesma tela do modo por jogador; "Próximo" passa para o próximo time. Tem as mesmas opções do RF-04.11 (ordem: "Ordem dos times" ou "Sortear"; "Reiniciar o tempo a cada vez") e o mesmo alerta, pausa ao sair, retomada e salvamento do modo por jogador; quando o tempo de um time acaba, o app só avisa (como no RF-04.7). O card mostra o nome do time, com a cor dele (RF-05.14), e os jogadores. Sem sorteio, a tela mostra "Sortear times", que leva ao sorteio e volta para o Timer (como o RF-03.7). Os times ficam fixos no relógio: um sorteio novo só vale num relógio novo ("Voltar" e "Começar relógio").

## Regras confirmadas

- 2026-12-05 (Yuiti): o timer fica no menu da sessão e também como opção em "Nova partida" (RF-04.8, RF-04.9). O comportamento ao zerar (RF-04.6) é escolhido na tela de configuração da partida ou no preset.
- 2026-12-05 (Yuiti): o alerta é vibração mais um bipe, e cada um pode ser desligado (RF-04.3). No Impostor o alerta continua só com vibração (ver [impostor.md](../jogos/impostor.md#regras-confirmadas)).
- 2026-12-05 (Yuiti): no modo por jogador, um botão grande "Próximo" passa a vez (RF-04.2).
- 2026-12-06 (Yuiti): o antigo "relógio de xadrez" com todos os jogadores passa a se chamar "Por jogador", com opção de ordenar os jogadores e de resetar o tempo ao passar (RF-04.11). O "Relógio de xadrez" vira um relógio de verdade, só para dois lados e sem nomes, com tempo total, incremento e ritmos populares prontos (RF-04.10, RF-04.12).
- 2026-12-07 (Yuiti): voltar do relógio de xadrez para a tela do timer precisa ser intuitivo e funcionar com um toque (RF-04.14).
- 2026-12-08 (Yuiti): no modo por jogador, "Novo relógio" passa a se chamar "Voltar" (descarta o relógio e volta para a configuração, com confirmação) (RF-04.2).
- 2026-12-10 (Yuiti): todo timer por turno (partida, Timer da sessão e Impostor) espera o botão "Começar", sem configuração (RF-04.15).
- 2026-12-15 (Yuiti): modo "Por time" no Timer, com tempo total por time e os times do último sorteio; sem sorteio, atalho "Sortear times" que volta para o Timer. Mostrar o jogador da vez dentro do time e a tela dividida do relógio de xadrez ficam de fora (RF-04.16).
- 2026-12-17 (Yuiti): os times ficam fixos no relógio por time depois que ele começa; um sorteio novo só vale num relógio novo (RF-04.16).
- 2026-12-23 (Yuiti): na partida, abrir outra tela pausa o timer por turno, e ele volta de onde parou (RF-04.15).
- 2026-12-24 (Yuiti): "Pausar" é o botão principal com o tempo correndo, e "Reiniciar" só aparece com o tempo parado, para um toque sem querer não perder a contagem (RF-04.15).

Decisões da implementação (2026-12-05), a validar:
- Duração de 10 s a 60 min. O + e o − andam de 10 s até 1 min, de 30 s até 10 min e de 1 min depois disso (RF-04.5).
- O modo por jogador tem o mesmo tempo para todos e é montado com os jogadores do momento em que começa. Quem entra depois só participa num relógio novo ("Voltar" e "Começar relógio").
- Sair da tela Timer ou minimizar o app pausa o modo por jogador e o relógio de xadrez; ao voltar eles estão pausados de onde pararam. Do relógio de xadrez, a seta do topo leva para a configuração (RF-04.14), então ele só fica pausado e salvo ao minimizar ou fechar o app. No modo por turno, o tempo também volta pausado.
- O modo por jogador só começa a contar ao tocar em "Começar"; "Próximo" sempre deixa o relógio correndo.
- Decisões de 2026-12-06, a validar: "ordenar os jogadores" virou a escolha entre ordem da lista e sorteio (a mesma da "Nova partida"), sem arrastar nomes. No relógio de xadrez, o lado de fora da vez e o relógio pausado não respondem ao toque; "Reiniciar" volta os dois lados ao ritmo escolhido. O ritmo é sempre o mesmo para os dois lados.
- Sair da partida para o menu da sessão e voltar traz o timer por turno de volta ao tempo cheio, parado em "Começar" (RF-04.15).

## Fluxo de telas

```
[Menu da sessão] ──► "Timer" ──► [Timer]
   ├─ Por turno: duração, vibrar, bipe ──► "Começar" ──► contagem (Pausar; parada, Retomar / Reiniciar)
   ├─ Por jogador: duração, ordem (lista / sortear), resetar ao passar, vibrar, bipe ──► "Começar relógio" ──► [Relógio]
   │    (vez de quem, tempo grande, "Começar"/"Próximo", lista com o tempo de cada um, Pausar, "Voltar" com confirmação ──► [Timer])
   ├─ Por time: duração, ordem (times / sortear), resetar ao passar, vibrar, bipe, times do último sorteio ──► "Começar relógio" ──► [Relógio] com um tempo por time
   │    sem sorteio (ou "Sortear outros times") ──► [Configurar sorteio] ──► [Resultado dos times] ──► "Voltar para o Timer"
   └─ Relógio de xadrez: ritmo (atalhos ou minutos + incremento), vibrar, bipe ──► "Começar relógio" ──► [Relógio de xadrez]
        (tela dividida em dois lados, o de cima invertido; Pausar/Retomar, Reiniciar, Voltar; a seta do topo também volta para [Timer])

[Nova partida] ──► "Usar timer por turno" (duração, só avisar / avisar e passar a vez, vibrar, bipe) ──► [Partida] com a contagem no cartão abaixo da vez
```
