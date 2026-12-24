# Fodinha

> Prefixo: FOD · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-01 (jogadores da sessão), RF-12.3 (botões − e + do contador), RF-11 (desfazer)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo do jogo

Jogo de baralho em que cada jogador aposta quantas vazas vai fazer na mão e perde vidas quando erra. O baralho, a manilha, as cartas por rodada, quem dá as cartas, a eliminação e o fim do jogo ficam **com a mesa**: cada grupo joga de um jeito.

O app é só o **caderninho do mestre**: um jogador cuida do celular e marca as **vidas** e as **apostas** de todos. O app pode calcular a perda de vidas ao fechar a rodada, mas não elimina ninguém e não registra vencedor.

- Roda no modo **standalone** e **100% offline** (RNF-01). Não há segredo: todos veem a tela, sem "Passe o celular".
- Usa os jogadores da **sessão ativa**.

## Requisitos

### FOD-01 — Começar o jogo
- FOD-01.1 A Fodinha é uma opção do seletor **"Jogo"** da "Nova partida", depois do Impostor (IMP-01.8), conforme a visibilidade em Presets (RF-10.8). Precisa de pelo menos **2 jogadores** na sessão; com menos, fica desabilitada (RF-10.13).
- FOD-01.2 Escolhida, a "Nova partida" troca a configuração do placar por uma explicação curta, o campo **"Vidas iniciais"** (padrão 5, de 1 a 99), o modo de contabilização (FOD-02.5) e o botão **"Começar Fodinha"**. Com preset, os campos vêm preenchidos e o botão usa o nome dele (RF-10.12). Se a sessão já tem uma Fodinha em andamento, o botão vira **"Continuar Fodinha"** e abre a que está em andamento.
- FOD-01.3 Com uma Fodinha em andamento, a aba Jogar do menu da sessão mostra **"Continuar Fodinha"**, que volta à tela do jogo.

### FOD-02 — Tela do jogo
- FOD-02.1 Uma linha por jogador, na ordem da tela Jogadores, com dois contadores lado a lado: **Vidas** e **Aposta**, cada um com os botões **−** e **+** do contador (RF-12.3), que andam de 1 em 1.
- FOD-02.2 As vidas começam no valor de "Vidas iniciais" e podem ser ajustadas pelos botões do mestre em ambos os modos. Podem chegar a 0 ou ficar negativas; o app não marca ninguém como eliminado.
- FOD-02.3 A aposta começa em 0 e não fica negativa.
- FOD-02.4 No topo: o número da **rodada atual** (começa em 1) e a **soma das apostas** da rodada, só como informação (o app não bloqueia nenhuma aposta).

- FOD-02.5 Nos Ajustes, um diálogo com `SegmentedControl` permite salvar o modo Manual ou Automática. O padrão de novas partidas é automático; partidas antigas sem modo permanecem manuais. A troca de modo não altera vidas, apostas ou o desfazer da última jogada.

### FOD-03 — Fechar rodada
- FOD-03.1 O botão **"Fechar rodada"** sinaliza que a mão acabou. No modo manual, age direto. No automático, abre `ConfirmDialog` com um contador de **Rounds feitos** (inicial 0, de 0 a 99) por jogador, aposta, penalidade e previsão de vidas. Cancelar não altera o jogo.
- FOD-03.2 Ao fechar, o app guarda para cada jogador a **aposta** e a **variação de vidas** na rodada (vidas ao fechar menos vidas ao abrir a rodada; normalmente uma perda, como "−2").
- FOD-03.3 Depois de guardar, as apostas voltam a 0 e a rodada atual sobe 1.

- FOD-03.4 No automático, ao confirmar, desconta `abs(aposta - rounds feitos)` das vidas atuais, respeitando os limites do contador. Ajustes manuais são cumulativos. Não valida a quantidade de cartas nem a soma dos rounds feitos. Registra também os rounds feitos no histórico.

### FOD-04 — Rodadas
- FOD-04.1 O ícone de tabela no canto superior direito (**"Rodadas"**) abre as rodadas fechadas, da mais recente para a primeira. Cada rodada é uma tabela com uma linha por jogador: a aposta e a variação de vidas (ex.: "Rodada 3 · Beltrano · apostou 5 · −2").
- FOD-04.2 A tabela é só de consulta. Rodadas automáticas mostram também os rounds feitos; rodadas manuais e antigas não mostram essa coluna.

### FOD-05 — Desfazer
- FOD-05.1 Desfaz a **última ação** do jogo: um toque em − ou +, ou um "Fechar rodada" (que volta as vidas, apostas, histórico e rodada como estavam antes do fechamento). Um nível só, como no RF-11.2.
- FOD-05.2 A confirmação (RF-11.3) diz o que será desfeito: o fim da rodada ou o ajuste nas vidas ou na aposta de um jogador.

### FOD-06 — Salvar e encerrar
- FOD-06.1 O jogo em andamento fica salvo na sessão e volta igual ao reabrir o app (RF-01.6).
- FOD-06.2 **"Encerrar Fodinha"**, ícone vermelho no topo ao lado de "Rodadas", pede confirmação (só "Encerrar", "Encerrar sem vencedor" e "Cancelar", sem texto) e tira o jogo da sessão. As vidas finais vão para o histórico de partidas (RF-09.4); sem vencedor, a linha mostra só as vidas de quando parou (RF-05.11); a Fodinha não vai para o placar, a colocação, o ranking nem o resumo da sessão.
- FOD-06.3 Jogador adicionado pelo host durante o jogo aparece com as vidas iniciais e aposta 0. Quem entra pelo próprio aparelho na sala online com um nome novo espera a próxima partida (RF-14.4). Quem sai some da tela, mas continua nas rodadas já fechadas.

## Fluxo de telas

```
[Nova partida] ──► Jogo "Fodinha" ──► vidas iniciais ──► "Começar Fodinha" ──► [Fodinha]
[Fodinha]: Vidas e Aposta (− e +) por jogador, rodada e soma das apostas no topo
   ├─ "Fechar rodada" ──► apuração (automático) ou direto (manual) ──► guarda a rodada, zera apostas, rodada + 1
   ├─ "Ajustes" ──► diálogo de contabilização manual/automática
   ├─ ícone de tabela no topo ──► [Rodadas] (tabela)
   ├─ "Desfazer" (ícone no topo) ──► confirmação
   └─ "Encerrar Fodinha" (ícone no topo) ──► confirmação ──► [Menu principal]
```

## Regras confirmadas

Decisões do Yuiti (2026-12-06):
- O app é só auxiliar e genérico: não trata baralho, manilha, empate de cartas, cartas por rodada, carta na testa, restrição da aposta do último, quem dá as cartas, eliminação, fim nem desempate. Tudo isso fica com a mesa.
- Vidas e apostas são contadores editáveis pelo mestre em ambos os modos.
- A soma das apostas aparece na tela.
- "Fechar rodada" registra as apostas e a variação de vidas de cada jogador.
- 2026-12-13 (Yuiti): apuração automática no fechamento com o termo "Rounds feitos", uma vida por round de diferença, ajuste manual de vidas e apostas permitido, modo alterável nos ajustes, sem controle das cartas distribuídas ou eliminação.
- 2026-12-08 (Yuiti): "Rodadas" vira ícone no topo (FOD-04.1).
- 2026-12-23 (Yuiti): "Encerrar Fodinha" vira ícone no topo (FOD-06.2, [guia de interface](../../interface.md#cabeçalho)).

Decisão da implementação (2026-12-06), a validar:
- Como o Impostor, a Fodinha começa pela "Nova partida" e pode ficar aberta junto com partidas de placar e com o Impostor (uma por jogo, RF-01.3).
