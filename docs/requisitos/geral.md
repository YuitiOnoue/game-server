# Requisitos gerais — Auxiliar de Jogos em Grupo (mobile)

> Índice e registro de IDs (fase e status de cada requisito): [README.md](README.md)

---

## 1. Visão geral

Aplicativo mobile que **auxilia a condução de jogos presenciais em grupo** (tabuleiro, cartas ou jogos falados). Ele não é o jogo: é a "mesa de apoio". Divide times, organiza turnos, controla tempo, marca placar, sorteia, distribui funções secretas e fornece palavras.

- **Público:** grupos de amigos jogando juntos no mesmo local.
- **Escala:** de 1 (uso solo dos utilitários) até algumas dezenas de jogadores por sessão.
- **Hospedagem:** nenhuma. Tudo roda localmente no aparelho.
- **Natureza:** o núcleo é **genérico**. O app oferece utilitários configuráveis (as [funcionalidades](funcionalidades/)). Jogos específicos com regras próprias ficam documentados à parte, em [`jogos/`](jogos/), e reaproveitam esses utilitários.

## 2. Modos de operação

| Modo | Descrição | Prioridade |
|---|---|---|
| **Standalone (passa e repassa)** | Um único celular é usado por todos e passado de jogador para jogador. | **Fases 1 a 6** |
| **Rede local** | Um celular atua como host e os demais se conectam via rede local (intranet/hotspot). | **Despriorizado** (ver §9) |

## 3. Conceitos e fluxo principal

```
Sessão ──► Jogadores ──► Partida(s) ──► Jogo / Preset ──► Utilitários habilitados
```

1. **Sessão:** encontro do grupo. O usuário cria uma sessão e informa os jogadores.
2. **Jogadores:** nomes digitados na hora, sem cadastro nem perfil persistente.
3. **Partida:** dentro da sessão, escolhe-se o jogo ou um preset e quais utilitários estarão ativos.
4. **Preset (jogo configurado):** um conjunto salvo de utilitários habilitados e seus parâmetros (ex.: "Noite de Truco": 2 times, placar até 12, sem timer). Pode ser reutilizado em sessões futuras.
5. Uma sessão pode ter **várias partidas**, e o histórico delas alimenta a divisão ranqueada de times (RF-02).

## 4. Requisitos funcionais

Cada utilitário pode ser **habilitado/desabilitado individualmente** (checkbox) por jogo/preset, e cada opção dele é **parametrizável**.

Os requisitos funcionais ficam um arquivo por funcionalidade, em [`funcionalidades/`](funcionalidades/). A lista completa de IDs está no [índice](README.md#registro-de-ids).

## 5. Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF-01 | **100% offline (must have).** Nenhuma funcionalidade depende de internet. |
| RNF-02 | Plataformas: **Android e iOS**. |
| RNF-03 | Idioma: **somente português (PT-BR)** por ora. Textos devem ficar externalizados para facilitar i18n futura. |
| RNF-04 | Persistência **local** no aparelho (sessões, jogadores, sorteios, dados personalizados, presets, listas de palavras, histórico). |
| RNF-05 | Sem servidor, sem conta e sem coleta de dados. |
| RNF-06 | Usabilidade em mesa: botões grandes, alto contraste, leitura à distância e operação rápida ao passar o aparelho. **Botão sempre tem cor** (azul cheio, azul claro ou, para ações que encerram ou apagam, vermelho claro); aviso é texto cinza em itálico, sem fundo; resultado aparece numa faixa verde *(decidido em 2026-12-05)*. |
| RNF-07 | Manter a tela ligada enquanto houver sessão ativa em uso (wake lock). |
| RNF-08 | Suportar até algumas dezenas de jogadores por sessão sem degradação. |

## 6. Stack recomendada

> **Decisão (2026-11-30):** stack alterada de Flutter para **React Native + Expo + TypeScript**.

| Camada | Escolha | Justificativa |
|---|---|---|
| Framework | **React Native + Expo** | Uma base de código para Android e iOS, testes rápidos no aparelho via Expo Go, offline por natureza. |
| Linguagem | **TypeScript** | Tipagem estática. A lógica de jogo pode ser reaproveitada em um futuro cliente web (modo rede). |
| Persistência | **expo-sqlite + Drizzle ORM** | Relacional, tipado, bom para sessão → partidas → resultados. |
| Estado | **Zustand** | Simples, pouco boilerplate, fácil de testar. |
| Animações | **Reanimated** (+ **Skia** se necessário) | Roleta, dados e timer com animações fluidas. |
| Recursos nativos | `expo-haptics`, `expo-audio`, `expo-keep-awake` | Vibração e som do timer (RF-04.3) e tela ligada (RNF-07). |
| Build / distribuição | **EAS Build** | Gera builds iOS sem precisar de Mac. Permite atualizações OTA. |

**Diretriz de arquitetura:** manter a lógica de jogo (turnos, placar, times, sorteios) em **TypeScript puro**, sem dependência de React Native. Isso facilita testes e permite reaproveitar a lógica no cliente web do futuro modo rede.

**Impacto no modo rede (futuro):** com React Native, um servidor HTTP/WebSocket embutido no app depende de bibliotecas nativas da comunidade (ex.: `react-native-tcp-socket`), menos maduras que o `dart:io`, e exige *development build* (o Expo Go não serve). Em contrapartida, a página web servida aos convidados pode ser em React/TypeScript e compartilhar a lógica de jogo com o app.

## 7. Roadmap em fases

A entrega é **faseada**. Todas as fases rodam no modo **standalone** e **offline**. Os requisitos de cada fase e o status de cada um estão no [registro de IDs](README.md#registro-de-ids).

| Fase | Entrega | Status |
|---|---|---|
| **1. Lobby + Times + Dados** | Criar e retomar sessão, gerenciar jogadores, sortear times (aleatório, manual e restrições de formação), dados e cara ou coroa | Implementada (em validação) |
| **2. Partida básica** | Turnos, placar, condição de vitória, empate, desfazer, resumo da sessão, tela ligada, resultado de jogo fora do app | Implementada (em validação) |
| **3. Jogo Impostor** | Primeiro jogo pronto: palavra secreta no passa e repassa, rodadas de dicas com timer, votação aberta ou fechada, pontos na sessão ([impostor.md](jogos/impostor.md)) | Implementada (em validação) |
| **4. Times ranqueados + Presets** | Ranking por jogo com base no placar, presets salvos, exemplos, QR code | Planejada |
| **5. Utilitários** | Timer, roleta, sorteio de quem começa, contadores, dedos na tela | Planejada |
| **6. Jogos com segredo** | Funções secretas, banco de palavras, histórico de partidas | Planejada |

**Dependências:** o Impostor (Fase 3) usa a persistência de partida, o placar da sessão, o desfazer e o resumo da Fase 2. O modo ranqueado (Fase 4) depende dos resultados de partida registrados pelo placar (Fase 2).

**Futuro / despriorizado:** modo rede local, perfis persistentes de jogador, estatísticas por jogador, outros idiomas.

## 8. Mapa de navegação

Telas que já existem no app. Cada jogo ou funcionalidade nova atualiza este mapa no mesmo PR; o fluxo detalhado de cada uma fica no arquivo dela.

```
[Tela inicial]
   ├─ "Iniciar sessão" ──► [Nome da sessão (opcional) + cadastro de jogadores] ──► [Menu principal]
   ├─ "Retomar sessão" (se houver sessões abertas) ──► [Lista de sessões abertas] ──► [Menu principal]
   └─ "Sessões arquivadas" ──► [Lista de arquivadas] ──► [Consulta (somente leitura)] / "Excluir"

[Menu principal]   (exibe o último sorteio de times, se houver)
   ├─ card do último sorteio: "Informar resultado" ──► [vencedor ou empate] ──► "Sortear novos times?" ──► [Configurar sorteio]
   ├─ "Nova partida" ──► [Configurar partida] ──► [Partida] (vez, placar, desfazer, vitória) ──► [Menu principal]
   │   ou "Continuar partida", se houver uma em andamento
   ├─ "Sortear times" (2+ jogadores) ──► [Configurar sorteio] ──► (aviso se divisão desigual) ──► [Resultado dos times] ──► [Menu principal]
   ├─ "Impostor" (3+ jogadores) ──► [Menu do Impostor] ──► [Configurar] ──► [Palavra do mestre ou rodada de palavras] ──► [Distribuição secreta]
   │   ──► [Rodada de dicas] ──► [Votação aberta ou fechada] ──► [Eliminação] ──► [Resultado]
   │   (fluxo completo em jogos/impostor.md)
   ├─ "Dados e moeda" ──► [Tela de dados] ──► "Jogar" ──► [Resultado] ──► "Voltar" ──► [Tela de dados]
   │                       ├─ "Adicionar dado personalizado" ──► [Dado personalizado]
   │                       └─ "Histórico" ──► [Histórico da sessão]
   ├─ "Jogadores" (adicionar/editar/remover/reordenar)
   ├─ "Trocar sessão" ──► [Lista de sessões abertas]
   └─ "Encerrar sessão" ──► sessão arquivada ──► [Resumo da sessão]
```

## 9. Itens em aberto / decisões futuras

Itens que valem para o app todo. Os de uma funcionalidade ficam no arquivo dela (ranqueamento em [times.md](funcionalidades/times.md#itens-em-aberto), base de palavras em [palavras.md](funcionalidades/palavras.md#itens-em-aberto), presets de exemplo em [presets.md](funcionalidades/presets.md#itens-em-aberto)).

1. **Modo rede.** Arquitetura a definir. A hipótese mais coerente com o requisito offline é o celular-host rodar um servidor local (HTTP/WebSocket) e servir uma **página web** (React), para que os outros entrem pelo navegador sem instalar o app. Um servidor "na web" (internet) conflita com o RNF-01. Risco técnico: precisa validar uma biblioteca de servidor embutido para React Native (ver §6).
2. **Entrada na sessão em rede.** QR code, código de sala, descoberta automática (mDNS) ou hotspot. Pendente de definição.
3. **Identidade.** Nome do app e identidade visual.
