# Personalizar mesa

> Requisitos: RF-21 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## RF-21 — Componentes da Partida livre

- RF-21.1 Na Partida offline, **Personalizar mesa** abre o editor comum à Partida livre e aos [presets](presets.md). O início rápido mantém as últimas regras da sessão. Pode desligar o placar e combinar turnos, timer por turno, atalhos, contadores e resultados. Uma mesa precisa de pelo menos um recurso. Um campo por time exige times sorteados.
- RF-21.2 **Adicionar componente** cria um contador ou resultado por jogador, por time ou para a mesa. O nome é único na mesa. Os limites são inteiros de −9999 a 9999. Cada contador tem valor inicial, passo positivo (padrão 1), soma opcional e opção de restaurar o valor inicial a cada rodada. Os valores de cada partida são independentes dos [contadores da sessão](contadores.md). Quem o anfitrião inclui começa com os valores iniciais. Uma saída preserva as rodadas anteriores.
- RF-21.3 **Descontar diferença** associa dois contadores distintos e um resultado do mesmo grupo. No modo automático, ao fechar a rodada o grupo informa o resultado e confere quanto o destino perderá. O desconto é a diferença absoluta entre o primeiro contador e o resultado, respeitando os limites do destino. No manual, o grupo ajusta o destino e o app dispensa esse resultado. Outros resultados continuam disponíveis. O destino precisa acumular valores.
- RF-21.4 **Fechar rodada** registra resultados, valores e variações antes de restaurar contadores. Cancelar descarta toda a prévia. A apuração, a restauração, as eliminações e eventuais ajustes do placar e passagem da vez são desfeitos juntos (RF-11). **Rodadas** mostra o histórico em ordem decrescente. Durante a partida, pode ajustar valores e alternar a apuração em Ajustes. Componentes e vínculos só mudam antes de começar. A remoção avisa quais regras serão perdidas.
- RF-21.5 Sem placar, um contador acumulado por jogador pode determinar o vencedor pelo maior valor no encerramento. **Eliminar ao zerar** é opcional e requer um contador por jogador que comece positivo e aceite zero. Na apuração, quem terminar com zero ou menos sai das próximas rodadas. Com um sobrevivente, sugerir o encerramento. Se os últimos participantes forem eliminados na mesma rodada, oferecer empate ou desfazer a rodada. Se o último sobrevivente for eliminado sozinho, oferecer encerramento sem vencedor ou desfazer a rodada. Sem placar, os recursos ficam no histórico, fora do ranking, do resumo e da ordenação por colocação.
- RF-21.6 **Usar exemplo** oferece [Fodinha](../jogos/fodinha.md) no editor, com dois ou mais jogadores, sem placar nem turno, cinco vidas, aposta de 0 a 99 com soma e restauração, vazas realizadas de 0 a 99, desconto automático, maior saldo de vidas vence e eliminação manual. O jogo dedicado continua no seletor.
- RF-21.7 Um preset guarda as definições e vínculos. Os valores, participantes e rodadas são exclusivos da partida. Presets com componentes usam QR de versão 4. As versões 1 a 3 continuam legíveis. Os novos controles ficam no aparelho do anfitrião. A sala mantém o compartilhamento de vez, tempo e placar quando habilitados (RF-14.12).

## Regras confirmadas

- 2026-12-28 (Yuiti) — Início rápido, personalização opcional, regras prontas e exemplo editável dentro do editor. Nesta etapa o grupo joga com um celular. A Fodinha dedicada e seus presets continuam disponíveis.
