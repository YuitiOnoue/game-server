# Presets / jogos configurados

> Requisitos: RF-10 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Conjuntos salvos de utilitários habilitados e seus parâmetros, reutilizáveis entre sessões e compartilháveis por QR code.

## RF-10 — Presets / jogos configurados
- RF-10.1 Criar um preset escolhendo quais utilitários ficam habilitados (checkboxes).
- RF-10.2 Parametrizar cada utilitário dentro do preset (timer, placar, regras de turno etc.).
- RF-10.3 Salvar, editar, duplicar e excluir presets.
- RF-10.4 Escolher um preset ao iniciar a partida, ou montar uma configuração avulsa.
- RF-10.5 **Alterar a configuração durante a partida** (ex.: mudar o tempo do timer). A mudança vale para a partida em andamento; salvar no preset é opcional.
- RF-10.6 **Presets de exemplo:** o app já vem com alguns presets prontos, que o usuário pode editar, duplicar ou excluir.
- RF-10.7 **Compartilhar por QR code:** um aparelho exibe o QR code do preset e outro o importa pela câmera, sem precisar de rede.
  - O QR code carrega **apenas a configuração** (utilitários, parâmetros e funções secretas). Listas de palavras próprias **não** são incluídas.
  - Ao importar um preset com nome já existente, o app cria uma **cópia** (ex.: "Truco (2)").

## Itens em aberto

- **Presets de exemplo.** Decidido que o app vem com presets prontos (RF-10.6). Falta definir quais jogos e as configurações de cada um.
