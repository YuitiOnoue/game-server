# Presets / jogos configurados

> Requisitos: RF-10 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Conjuntos salvos de utilitários habilitados e seus parâmetros, reutilizáveis entre sessões e compartilháveis por QR code.

## RF-10 — Presets / jogos configurados
- RF-10.1 Criar um preset com o **nome do jogo**, a configuração da partida e os utilitários habilitados (checkboxes). Cada utilitário habilitado (dados e moeda, roleta, timer, contadores, dedos na tela) vira um **atalho** na tela da partida.
- RF-10.2 Parametrizar o preset: tudo o que a "Nova partida" configura (unidade do turno, ordem inicial, regras de turno, timer por turno, placar, condição de vitória, empate) e os **pesos do ranking** (vitórias, posição final e pontos, de 0 a 3 cada, RF-02.3.1).
- RF-10.3 Salvar, editar, duplicar e excluir presets. O nome é obrigatório e único (sem diferenciar maiúsculas e acentos). A cópia ganha o próximo número livre (ex.: "Truco (2)"). Excluir um preset não apaga as partidas jogadas com ele.
- RF-10.4 Escolher um preset ao iniciar a partida, ou montar uma configuração **avulsa**. O preset preenche o nome do jogo e a configuração da "Nova partida"; o que for mudado ali vale só para aquela partida.
- RF-10.5 **Alterar a configuração durante a partida:** o botão **"Ajustes"** na partida muda o timer por turno (ligar, desligar, tempo) e a meta de vitória (pontos ou rodadas). A mudança vale para a partida em andamento; a caixa **"Salvar também no preset"** leva a mudança para o preset de onde a partida veio.
- RF-10.6 **Presets de exemplo:** o app já vem com presets prontos, que o usuário pode editar, duplicar ou excluir:
  - **Truco:** por time, até 12 pontos.
  - **Tranca:** por time, até 3000 pontos, aceita pontuação negativa.
  - **Copas:** por jogador, menor pontuação vence, acaba quando alguém chega a 100.
  - **Mímica:** por time com rodízio interno, timer de 60 s que passa a vez, até 10 pontos.
  - **Partida livre:** por jogador, fim manual, com atalho para dados e moeda.
- RF-10.7 **Compartilhar por QR code:** um aparelho exibe o QR code do preset ("Compartilhar por QR code" no editor) e outro o importa pela câmera ("Importar por QR code" na lista de presets), sem precisar de rede. Depois de importar, o app abre o preset novo no editor.
  - A câmera só é pedida na tela de importar. Se a permissão estiver bloqueada, o app explica e oferece abrir as configurações do celular.
  - Um QR code que não é de preset mostra um aviso e a câmera continua lendo.
  - O QR code carrega **apenas a configuração** (utilitários, parâmetros e funções secretas). Listas de palavras próprias **não** são incluídas.
  - Ao importar um preset com nome já existente, o app cria uma **cópia** (ex.: "Truco (2)").

## Regras confirmadas

Decisões de 2026-12-05 (Yuiti):
- Os presets valem para **todas as sessões**. Ficam em **"Presets"** na tela inicial e são escolhidos em "Nova partida".
- Os presets de exemplo são os do RF-10.6.
- O QR code (RF-10.7) usa a câmera, uma dependência nativa: precisa de APK novo.
