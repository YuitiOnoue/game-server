# Requisitos gerais — Auxiliar de Jogos em Grupo (mobile)

> Índice e registro de IDs (fase e status de cada requisito): [README.md](README.md)

---

## 1. Visão geral

Aplicativo mobile que **auxilia a condução de jogos presenciais em grupo** (tabuleiro, cartas ou jogos falados). Ele não é o jogo: é a "mesa de apoio". Divide times, organiza turnos, controla tempo, marca placar, sorteia, distribui funções secretas e fornece palavras.

- **Público:** grupos de amigos jogando juntos no mesmo local.
- **Escala:** de 1 (uso solo dos utilitários) até algumas dezenas de jogadores por sessão.
- **Hospedagem:** nenhuma no modo standalone, em que tudo roda localmente no aparelho. O modo online usa uma sala na nuvem que só repassa mensagens, e a versão web (RF-15) é uma página estática.
- **Natureza:** o núcleo é **genérico**. O app oferece utilitários configuráveis (as [funcionalidades](funcionalidades/)). Jogos específicos com regras próprias ficam documentados à parte, em [`jogos/`](jogos/), e reaproveitam esses utilitários.

## 2. Modos de operação

| Modo | Descrição | Prioridade |
|---|---|---|
| **Standalone (passa e repassa)** | Um único celular é usado por todos e passado de jogador para jogador. | **Fases 1 a 6** |
| **Online (opcional)** | O celular do host roda o jogo e os outros jogadores entram pelo navegador, pela internet, para ver os próprios segredos e votar ([modo-online.md](funcionalidades/modo-online.md)). | **Fase 8** |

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
| RNF-01 | **100% offline no modo standalone (must have).** Nenhuma funcionalidade do passa e repassa depende de internet. Só o modo online (RF-14), que é opcional, precisa de rede. |
| RNF-02 | Plataformas: **Android e iOS**, e navegador pela versão web (RF-15). |
| RNF-03 | Idioma: **somente português (PT-BR)** por ora. Textos devem ficar externalizados para facilitar i18n futura. |
| RNF-04 | Persistência **local** no aparelho (sessões, jogadores, sorteios, dados personalizados, presets, listas de palavras, histórico). |
| RNF-05 | Sem conta e sem coleta de dados. O único servidor é a sala do modo online (RF-14), que repassa mensagens e não guarda nada depois que a sala fecha. |
| RNF-06 | Usabilidade em mesa: botões grandes, alto contraste, leitura à distância e operação rápida ao passar o aparelho. **Botão sempre tem cor** (azul cheio, azul claro, vermelho claro para ações que encerram ou apagam e âmbar claro para ações que zeram algo; o significado de cada cor está no RNF-11); aviso é texto cinza em itálico, sem fundo; resultado aparece numa faixa verde *(decidido em 2026-12-05)*. Escolha de opção única não parece botão: as opções ficam presas num trilho cinza, a marcada em azul, com o nome do grupo em cima e, quando ajuda, uma frase que explica a opção marcada *(decidido em 2026-12-06)*. Os botões da tela inicial, do menu da sessão, da partida (incluindo o timer por turno e as janelas da partida), da Nova partida, do sorteio de times e dos utilitários, e as abas do menu da sessão, têm um **ícone desenhado** à esquerda do texto, do conjunto Material Community Icons (`@expo/vector-icons`), na cor do texto do botão; nada de emoji, e o texto continua sempre visível. Botão novo nessas telas ganha ícone *(decidido em 2026-12-06; ampliado em 2026-12-08)*. Atalho para uma tela de consulta (histórico de jogadas dos Dados e da Roleta, rodadas da Fodinha, evolução do placar) fica só como **ícone no canto superior direito** do cabeçalho *(decidido em 2026-12-08)*. |
| RNF-07 | Manter a tela ligada enquanto houver sessão ativa em uso (wake lock). |
| RNF-08 | Suportar até algumas dezenas de jogadores por sessão sem degradação. |
| RNF-09 | **Versão visível.** A tela inicial mostra no rodapé a versão do app e o número do build (ex.: "v0.5.0 (build 12)"), para saber qual APK está instalado. Como a versão é escolhida e publicada está no [README](../../README.md#versionamento) *(decidido em 2026-12-06)*. |
| RNF-10 | **Novidades da versão.** Tocar na versão do rodapé da tela inicial abre a tela **Novidades**, com o que mudou em cada versão, da mais nova para a mais antiga, em linhas curtas escritas para quem usa o app. A tela abre sozinha uma vez quando o app é aberto numa versão nova que traz linhas novas, com o selo "Novo" nas versões que a pessoa ainda não tinha visto; na primeira instalação ela não abre. O texto é o [CHANGELOG.md](../../CHANGELOG.md), e cada PR que sobe a versão traz a sua linha ([README](../../README.md#versionamento)) *(decidido em 2026-12-06)*. |
| RNF-11 | **Identidade visual e tema.** A cor principal é um **azul** (claro `#1A73D9`, escuro `#1F6FD1`), e cada cor tem um significado só: **azul** é a ação principal, **vermelho** encerra, apaga ou mostra erro, **âmbar** zera algo que dá para refazer (Zerar, Reiniciar o relógio de xadrez e a roleta) e **verde** mostra resultado. Texto sobre cor cheia tem contraste de pelo menos 4,5:1 nos modos claro e escuro. Roleta, dedos na tela e gráfico da evolução do placar usam o mesmo conjunto de 8 **cores de jogador**, na mesma ordem. O ícone do app e a tela de abertura são um dado branco sobre o azul. A tela inicial tem a escolha de **Tema**: Automático (segue o aparelho, padrão), Claro ou Escuro; a escolha fica salva no aparelho e vale para o app inteiro. Temas além de claro e escuro ficam para o futuro *(decidido em 2026-12-08)*. |

## 6. Stack recomendada

> **Decisão (2026-11-30):** stack alterada de Flutter para **React Native + Expo + TypeScript**.

| Camada | Escolha | Justificativa |
|---|---|---|
| Framework | **React Native + Expo** | Uma base de código para Android e iOS, testes rápidos no aparelho via Expo Go, offline por natureza. |
| Linguagem | **TypeScript** | Tipagem estática. A lógica de jogo é a mesma no app e na página web do modo online. |
| Persistência | **expo-sqlite + Drizzle ORM** | Relacional, tipado, bom para sessão → partidas → resultados. |
| Estado | **Zustand** | Simples, pouco boilerplate, fácil de testar. |
| Animações e desenho | **Reanimated** + **react-native-svg** | Giro da roleta (disco desenhado em SVG). |
| Recursos nativos | `expo-haptics`, `expo-audio`, `expo-keep-awake` | Vibração e som do timer (RF-04.3) e tela ligada (RNF-07). |
| Build / distribuição | **EAS Build** | Gera builds iOS sem precisar de Mac. Permite atualizações OTA. |
| Versão web | **Export estático do Expo** | A mesma base de código vira uma página estática, publicada a cada merge na `main` ([versao-web.md](funcionalidades/versao-web.md)). |

**Diretriz de arquitetura:** manter a lógica de jogo (turnos, placar, times, sorteios) em **TypeScript puro**, sem dependência de React Native. Isso facilita testes e permite reaproveitar a lógica na página web do modo online.

**Modo online:** os convidados usam a versão web do app (React Native Web, a mesma da prévia dos testes de ponta a ponta). A sala recomendada é um **Cloudflare Worker com Durable Object** por código de sala, via WebSocket, que só repassa mensagens entre o host e os convidados. Um servidor dentro do celular do host foi descartado: dependeria de bibliotecas nativas da comunidade, de *development build* e de permissões de rede local, e não funcionaria à distância.

## 7. Roadmap em fases

A entrega é **faseada**. As fases 1 a 6 rodam no modo **standalone** e **offline**; a fase 7 publica o app no navegador e a fase 8 acrescenta o modo online, opcional, que usa a página da versão web para os convidados. Os requisitos de cada fase e o status de cada um estão no [registro de IDs](README.md#registro-de-ids).

| Fase | Entrega | Status |
|---|---|---|
| **1. Lobby + Times + Dados** | Criar e retomar sessão, gerenciar jogadores, sortear times (aleatório, manual e restrições de formação), dados e cara ou coroa | Implementada (em validação) |
| **2. Partida básica** | Turnos, placar, condição de vitória, empate, desfazer, resumo da sessão, tela ligada, resultado de jogo fora do app | Implementada (em validação) |
| **3. Jogo Impostor** | Primeiro jogo pronto: palavra secreta no passa e repassa, rodadas de dicas com timer, votação aberta ou fechada, pontos na sessão ([impostor.md](jogos/impostor.md)) | Concluída |
| **4. Utilitários** | Timer (por turno, por jogador, relógio de xadrez e na partida), roleta com ou sem reposição, sorteio de quem começa, contadores, dedos na tela | Implementada (em validação) |
| **5. Times ranqueados + Presets** | Ranking por jogo com base no placar, presets salvos, exemplos, QR code | Implementada (em validação) |
| **6. Novos jogos** | Dicionário de palavras, histórico de partidas, Local secreto como atalho do Impostor ([local-secreto.md](jogos/local-secreto.md)), jogo Fodinha com vidas e apostas ([fodinha.md](jogos/fodinha.md)) | Implementada (em validação) |
| **7. Versão web** | App completo no navegador, instalável na tela inicial e offline, com publicação automática ([versao-web.md](funcionalidades/versao-web.md)) | Em desenvolvimento |
| **8. Modo online** | Sala online com QR code, convidados pelo navegador, segredos e votação do Impostor no aparelho de cada um ([modo-online.md](funcionalidades/modo-online.md)) | Planejada |

**Dependências:** o Impostor (Fase 3) usa a persistência de partida, o placar da sessão, o desfazer e o resumo da Fase 2. O modo online (Fase 8) usa a versão web (Fase 7) como página dos convidados. O modo ranqueado (Fase 5) depende dos resultados de partida registrados pelo placar (Fase 2). Os presets (Fase 5) guardam a configuração dos utilitários (Fase 4), por isso vêm depois deles.

**Futuro / despriorizado:** funções secretas ([RF-07](funcionalidades/funcoes-secretas.md)), perfis persistentes de jogador, estatísticas por jogador, outros idiomas.

## 8. Mapa de navegação

Telas que já existem no app. Cada jogo ou funcionalidade nova atualiza este mapa no mesmo PR; o fluxo detalhado de cada uma fica no arquivo dela.

```
[Tela inicial]
   ├─ "Iniciar sessão" ──► [Nome da sessão (opcional) + cadastro de jogadores] ──► [Menu principal]
   ├─ "Retomar sessão" (se houver sessões abertas) ──► [Lista de sessões abertas] ──► [Menu principal]
   ├─ "Sessões arquivadas" ──► [Lista de arquivadas] ──► [Consulta (somente leitura)] / "Excluir"
   ├─ "Presets" ──► [Lista de presets] ──► "Novo preset" / tocar num preset ──► [Editar preset] ("Duplicar", "Excluir")
   │                 │                                          └─ "Compartilhar por QR code" ──► [QR code do preset]
   │                 └─ "Importar por QR code" ──► [Câmera] ──► [Editar preset] (o importado)
   ├─ versão no rodapé ──► [Novidades] (abre sozinha uma vez depois de atualizar)
   └─ "Dicionário" ──► [Categorias] ──► tocar numa categoria ──► [Palavras da categoria] ──► tocar numa palavra ──► [Editar palavra]
                        │                                        ├─ "Compartilhar" ──► [Texto para compartilhar]
                        │                                        ├─ "QR code" ──► [QR code da categoria] (ou aviso se for grande demais)
                        │                                        └─ "Excluir categoria"
                        ├─ "Adicionar palavras" ──► [Colar uma por linha]
                        │                            └─ "Ler QR code" ──► [Câmera] ──► [Colar uma por linha] (com o texto lido)
                        ├─ "Compartilhar tudo" ──► [Texto para compartilhar]
                        └─ "Restaurar lista inicial"

[Menu principal]   (abas embaixo: Jogar, Ferramentas e Sessão; abre em Jogar)
   ├─ seta do topo ou voltar do Android ──► "Voltar para a tela inicial?" ──► [Tela inicial]
   ├─ aba "Jogar" (card de jogadores e último sorteio de times, se houver)
   │  ├─ card do último sorteio: "Informar resultado" ──► [vencedor ou empate] ──► "Sortear novos times?" ──► [Configurar sorteio]
   │  ├─ "Continuar <jogo>" (um por partida em andamento; sem nome, "Continuar partida") ──► [Partida]
   │  ├─ "Nova partida" ──► [Configurar partida] (Partida livre, preset ou Impostor) ──► [Partida] (vez, placar, desfazer, vitória) ──► [Menu principal]
   │  │   jogo que já tem partida em andamento: "Continuar <jogo>" ──► [Partida]
   │  │   na partida: atalhos do preset (dados, roleta, timer, contadores, dedos, palavras) e "Ajustes" ──► [Ajustes da partida]
   │  │   na partida: ícone de gráfico no topo ──► [Evolução do placar] (gráfico e tabela por rodada); encerrada, mostra a colocação final
   │  │   por time sem times sorteados: "Sortear times" ──► [Configurar sorteio] ──► [Resultado dos times] ──► "Voltar para Nova partida"
   │  ├─ "Sortear times" (2+ jogadores) ──► [Configurar sorteio] (aleatório, manual ou ranqueado) ──► (aviso se divisão desigual) ──► [Resultado dos times] ──► [Menu principal]
   │  ├─ "Continuar Impostor" (se houver partida do Impostor em andamento) ──► [Partida do Impostor] ──► [Menu principal]
   │  └─ Nova partida com "Impostor" (3+ jogadores), configurado ali ──► "Começar Impostor" ──► [Palavra do mestre, rodada de palavras ou sorteio do dicionário] ──► [Distribuição secreta]
   │      ──► [Rodada de dicas] ──► [Votação aberta ou fechada] ──► [Eliminação] ──► [Resultado] ──► [Placar do Impostor] ──► [Menu principal]
   │      "Placar do Impostor" na Nova partida ──► [Placar do Impostor] (pontos, palavras restantes, "Nova rodada de palavras")
   │      (fluxo completo em jogos/impostor.md)
   │      Nova partida com "Local secreto" (4+ jogadores) ──► a mesma configuração, já preenchida (LOC-09) ──► "Começar Local secreto" ──► [Distribuição secreta]
   ├─ Nova partida com "Fodinha" (2+ jogadores) ──► vidas iniciais ──► "Começar Fodinha" ──► [Fodinha] (vidas e apostas, "Fechar rodada", "Desfazer")
   │      ├─ ícone de tabela no topo ──► [Rodadas da Fodinha]
   │      └─ "Encerrar Fodinha" ──► [Menu principal] (o resultado vai para o histórico); em andamento, a aba Jogar mostra "Continuar Fodinha"
   ├─ aba "Ferramentas"
   │  ├─ "Dados e moeda" ──► [Tela de dados] ──► "Jogar" ──► [Resultado] ──► "Voltar" ──► [Tela de dados]
   │  │                       ├─ "Adicionar dado personalizado" ──► [Dado personalizado]
   │  │                       └─ ícone de histórico no topo ──► [Histórico da sessão]
   │  ├─ "Roleta" ──► [Roleta] (jogadores, letras ou listas) ──► "Girar" ──► resultado na mesma tela
   │  │                ├─ "Nova lista" / "Editar lista" ──► [Lista da roleta]
   │  │                └─ ícone de histórico no topo ──► [Histórico da sessão]
   │  ├─ "Timer" ──► [Timer] (por turno; por jogador ou relógio de xadrez: "Começar relógio" ──► [Relógio] ou [Relógio de xadrez], que volta para [Timer])
   │  ├─ "Contadores" ──► [Contadores] ──► "Novo contador" / editar ──► [Contador]
   │  │                   "Por time" sem sorteio ──► "Sortear times" ──► [Configurar sorteio] ──► [Resultado dos times] ──► "Voltar para o contador"
   │  ├─ "Dedos na tela" ──► [Dedos na tela]
   │  ├─ "Palavras" ──► [Palavras] (categoria, proibidas) ──► "Sortear palavra" ──► "Toque para ver a palavra" ──► "Próxima palavra"
   │  └─ "Histórico de jogadas" ──► [Histórico da sessão]
   └─ aba "Sessão"
      ├─ "Jogadores" (adicionar/editar/remover/reordenar; "Ordenar": por colocação, alfabética, aleatória ou por cadastro)
      ├─ "Histórico de partidas" ──► [Histórico] (partidas da sessão, filtro "Jogo")
      ├─ "Trocar sessão" ──► [Lista de sessões abertas]
      └─ "Encerrar sessão" ──► sessão arquivada ──► [Resumo da sessão]
```

## 9. Itens em aberto / decisões futuras

Itens que valem para o app todo. Os de uma funcionalidade ficam no arquivo dela (provedor da sala online em [modo-online.md](funcionalidades/modo-online.md#itens-em-aberto)).

1. **Identidade.** Nome do app e identidade visual.
