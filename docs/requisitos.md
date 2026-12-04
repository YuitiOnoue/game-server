# Documento de Requisitos — Auxiliar de Jogos em Grupo (mobile)

> Status: **v1.0 — Fase 1 implementada (em validação no celular)** · Data: 2026-11-30
> Origem: sessão de levantamento de requisitos (entrevista)

---

## 1. Visão geral

Aplicativo mobile que **auxilia a condução de jogos presenciais em grupo** (tabuleiro, cartas ou jogos falados). Ele não é o jogo: é a "mesa de apoio". Divide times, organiza turnos, controla tempo, marca placar, sorteia, distribui funções secretas e fornece palavras.

- **Público:** grupos de amigos jogando juntos no mesmo local.
- **Escala:** de 1 (uso solo dos utilitários) até algumas dezenas de jogadores por sessão.
- **Hospedagem:** nenhuma. Tudo roda localmente no aparelho.
- **Natureza:** inicialmente **genérico**. O app oferece utilitários configuráveis e não traz roteiros de jogos específicos com regras embutidas.

## 2. Modos de operação

| Modo | Descrição | Prioridade |
|---|---|---|
| **Standalone (passa e repassa)** | Um único celular é usado por todos e passado de jogador para jogador. | **Fases 1 a 5** |
| **Rede local** | Um celular atua como host e os demais se conectam via rede local (intranet/hotspot). | **Despriorizado** (ver §8) |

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

### RF-01 — Sessão e jogadores · Fase 1
- RF-01.1 Criar uma sessão, com **nome opcional**. Se o nome ficar vazio, ela recebe a data e a hora de criação (ex.: "30/11/2026 20:15").
- RF-01.2 Adicionar, editar, remover e reordenar jogadores digitando nomes.
- RF-01.3 *(Fase 2)* Iniciar uma ou mais partidas dentro da sessão.
- RF-01.4 Não há cadastro/perfil persistente de jogador.
- RF-01.5 A sessão é **encerrada manualmente** pelo usuário. Até lá ela fica aberta e pode ser retomada (inclusive em outro dia).
  - Ao encerrar, a sessão é **arquivada**: fica disponível **apenas para consulta** e **não pode ser reaberta**.
  - **Excluir** só é possível para sessões arquivadas (fluxo: aberta → arquivada → excluída).
- RF-01.6 **Retomada automática:** o estado da sessão é salvo continuamente. Se o app for fechado ou morto pelo sistema, tudo volta exatamente de onde parou.
  - Fase 1: jogadores, último sorteio de times, dados personalizados, seleção atual da tela de dados e histórico de jogadas.
  - Fases seguintes: partida em andamento (vez, timer, placar, funções distribuídas, palavras já sorteadas).
- RF-01.7 Jogadores podem ser **adicionados ou removidos a qualquer momento** pelo menu principal. Se um jogador removido estava no último sorteio, ele **apenas sai do time**; o restante do sorteio é mantido. A partir da Fase 2, isso vale também durante uma partida (ex.: alguém chegou ou foi embora), e a ordem de turnos e o placar se ajustam.
- RF-01.8 *(Fase 2)* **Resumo ao encerrar a sessão:** tela com o resultado de cada partida, vencedores por jogo e placar geral da sessão. Esse resumo não gera estatística persistente por jogador (ver RF-09.2).
- RF-01.9 **Mínimo de 1 jogador** por sessão (uso solo de utilitários como cara ou coroa e dados).
- RF-01.10 **Nomes de jogadores não podem se repetir** dentro da sessão.
- RF-01.11 **Múltiplas sessões:** podem existir várias sessões abertas, mas só uma fica **ativa** por vez. O usuário troca a sessão ativa por uma lista de sessões abertas. A lista **sempre é exibida**, mesmo quando há apenas uma sessão aberta.

### RF-02 — Divisão de times · Fase 1
- RF-02.1 Modo **aleatório**.
- RF-02.2 Modo **manual** (usuário arrasta/atribui jogadores aos times).
- RF-02.3 *(Fase 3)* Modo **ranqueado**: equilibra os times com base nos resultados das partidas anteriores **da mesma sessão**.
  - RF-02.3.1 **Critério de força configurável por preset**, combinando: número de vitórias, pontos acumulados e posição final em cada partida.
  - RF-02.3.2 O ranking é **separado por jogo/preset** dentro da sessão (o resultado do Truco não influencia os times do Imagem & Ação).
  - RF-02.3.3 Sem histórico (primeira partida daquele jogo na sessão), o modo ranqueado fica **indisponível**. Só os modos aleatório e manual são oferecidos.
- RF-02.4 Configurar o número de times (**2 ou mais**) ou o número de jogadores por time.
- RF-02.5 **Restrições de formação**, que valem para os modos aleatório e ranqueado:
  - **Fixar jogador em um time** ("sentado"): ele não entra no sorteio. Os demais são marcados como aleatórios.
  - **Sempre juntos:** dois ou mais jogadores ficam no mesmo time (ex.: casal).
  - **Sempre separados:** dois ou mais jogadores ficam em times opostos (ex.: rivalidade).
  - Se as restrições forem impossíveis de cumprir (ex.: 3 "sempre separados" em 2 times), o app avisa e não sorteia.
  - As restrições **ficam salvas na sessão** e vêm preenchidas no próximo sorteio. Elas só podem ser configuradas **na tela de sorteio**.
- RF-02.6 Cada time precisa ter **pelo menos 1 jogador**. O app **não exibe** quantidades de times maiores que o número de jogadores, e **não exibe** "Sortear times" no menu quando a sessão tem menos de 2 jogadores.
- RF-02.7 **Divisão desigual:** se os jogadores não se dividem igualmente (ex.: 7 em 2 times, 4×3), o app **avisa antes de sortear** e o usuário confirma ou ajusta a configuração.
- RF-02.8 **Nomes de times fixos** ("Time 1", "Time 2", …). Renomear e escolher cores ficam para o futuro.
- RF-02.9 O **último sorteio** fica salvo na sessão e é **exibido no menu principal**.

### RF-03 — Ordem e controle de turnos · Fase 2
- RF-03.1 Indicar claramente de quem é a vez (jogador ou time).
- RF-03.2 Ordem circular padrão.
- RF-03.3 Regras opcionais, cada uma habilitável por checkbox:
  - inverter sentido;
  - pular jogador;
  - eliminar jogador.
- RF-03.4 Definir a ordem inicial (manual ou via sorteio — RF-06).
- RF-03.5 **Unidade do turno configurável por preset:**
  - **por jogador:** a vez roda entre os jogadores;
  - **por time:** a vez alterna entre os times;
  - **por time com rodízio interno:** a vez alterna entre os times e, dentro de cada time, roda o jogador da vez (ex.: quem desenha no Imagem & Ação).
- RF-03.6 **Tela de troca de vez:** no modo standalone, a cada mudança de vez o app exibe "Passe o celular para Fulano" antes de mostrar o turno.

### RF-04 — Timer · Fase 4
- RF-04.1 Modo **tempo fixo por turno**.
- RF-04.2 Modo **tempo total por jogador** (estilo relógio de xadrez).
- RF-04.3 Alerta ao terminar: **som** e/ou **vibração**, ambos configuráveis.
- RF-04.4 Pausar, retomar e reiniciar.
- RF-04.5 Duração configurável.
- RF-04.6 **Comportamento ao zerar o tempo por turno, configurável por preset:** só alertar, ou alertar e passar a vez automaticamente.
- RF-04.7 No modo relógio de xadrez, quando o tempo total de um jogador acaba, o app **apenas avisa**, sem eliminar nem penalizar.

### RF-05 — Placar e pontuação · Fase 2
- RF-05.1 Pontuação por jogador ou por time.
- RF-05.2 Registro por rodada.
- RF-05.3 **Condição de vitória parametrizável por jogo**, por exemplo:
  - primeiro a atingir X pontos;
  - menor pontuação vence;
  - número fixo de rodadas.
- RF-05.4 O resultado da partida alimenta o ranqueamento da sessão (RF-02.3).
- RF-05.5 **Entrada de pontos** por botões rápidos (+1/−1) **e** por digitação do valor da rodada.
- RF-05.6 **Pontuação negativa** configurável por preset (permitir ou não).
- RF-05.7 Ao atingir a condição de vitória, o app **pergunta** se quer encerrar ("Fulano venceu, encerrar partida?"). O usuário pode confirmar ou continuar jogando.
- RF-05.8 **Empate configurável por preset:** registrar como empate, ou aplicar desempate por **decisão manual** (o grupo escolhe o vencedor entre os empatados).

### RF-11 — Desfazer · Fase 2
- RF-11.1 Desfazer a **última ação** da partida (marcação de ponto, passagem de vez, eliminação, sorteio).
- RF-11.2 Apenas um nível de desfazer; não há histórico navegável de ações.

### RF-06 — Sorteios e aleatoriedade · Fase 4 (dados e cara ou coroa: Fase 1)
- RF-06.1 *(Fase 4)* Sorteio de quem começa.
- RF-06.2 *(Fase 1)* Dados virtuais, com a quantidade de dados por rolagem configurável:
  - dados padrão: **d4, d6, d10, d20 e d100**;
  - **dados personalizados** (ver RF-06.12);
  - dado **"Jogadores"**: as faces são os jogadores atuais da sessão, para sortear um jogador. Aparece só com 2 ou mais jogadores, acompanha quem entra e sai, não entra na soma, e com quantidade maior que 1 o mesmo jogador pode sair de novo. O nome "Jogadores" fica reservado.
- RF-06.3 *(Fase 4)* Roleta (com opções definidas pelo usuário ou com os jogadores).
- RF-06.4 *(Fase 4)* Sorteio **com ou sem reposição**, configurável por preset (sem reposição, a opção sorteada sai da roleta).
- RF-06.5 *(Fase 1)* A tela de resultado exibe **apenas a jogada atual**. As jogadas anteriores ficam no **histórico de resultados da sessão** (RF-06.11).
- RF-06.6 *(Fase 1)* Animação e som nos sorteios **não são requisito**. Basta exibir o resultado com clareza.
- RF-06.7 *(Fase 1)* **Cara ou coroa.**
- RF-06.8 *(Fase 1)* **Dados personalizados ficam salvos apenas na sessão** em que foram criados.
- RF-06.9 *(Fase 1)* **Tela única de dados e moeda:**
  - lista todas as opções, com a moeda primeiro: moeda, d4, d6, d10, d20, d100 e os dados personalizados da sessão;
  - cada opção tem controles **+ / −** para definir a quantidade;
  - é possível **combinar tipos diferentes** na mesma jogada (ex.: 1×d20 + 2×d6 + 1 moeda);
  - um botão **"Jogar"** rola tudo o que foi selecionado de uma vez;
  - um botão **"Adicionar dado personalizado"** cria um novo dado ali mesmo (RF-06.12);
  - ao voltar do resultado, **as quantidades escolhidas continuam selecionadas**.
- RF-06.10 *(Fase 1)* **Tela de resultado da jogada:**
  - mostra **cada valor individualmente** (ex.: "Moeda: Cara · d6: 3, 5 · d20: 14");
  - mostra a **soma total** dos valores numéricos (dados padrão e faces numéricas de dados personalizados). Moeda e faces de texto não entram na soma;
  - tem botão **"Rolar novamente"**, que rola de novo a mesma seleção, grava a nova jogada no histórico e mostra só o novo resultado (com a indicação "2ª rolagem", "3ª rolagem"…);
  - tem botão **"Voltar"** para a tela de dados.
- RF-06.11 *(Fase 1)* **Histórico de resultados da sessão:** na tela de dados, um botão abre a lista das jogadas feitas na sessão.
- RF-06.12 *(Fase 1)* **Dados personalizados:**
  - criados pela opção **"Adicionar dado personalizado"** na tela de dados;
  - o usuário informa a **quantidade de faces** e **escreve o valor de cada face**;
  - o dado recebe um **nome** e passa a aparecer **junto com os dados padrão**, com seus controles + / −;
  - é possível criar **vários** dados personalizados na mesma sessão;
  - podem ser **editados e excluídos**;
  - as faces são **apenas texto livre** (sem cores ou imagens);
  - faces **numéricas entram na soma** (RF-06.10). Faces de texto não entram.

### RF-07 — Funções secretas · Fase 5
- RF-07.1 O usuário cria as funções e as quantidades na hora (ex.: "2 Lobisomens, 1 Vidente, resto Aldeão").
- RF-07.2 O app distribui as funções aleatoriamente.
- RF-07.3 Revelação no **modo passa e repassa**: tela de "passe para X", o jogador toca para ver a função, oculta e passa adiante, sem que os outros vejam.
- RF-07.4 Funções podem ser salvas no preset.

### RF-08 — Banco de palavras/cartas · Fase 5
- RF-08.1 O app traz uma **base inicial de palavras em PT-BR**.
- RF-08.2 O usuário pode **adicionar** palavras e listas próprias.
- RF-08.3 Sortear palavras sem repetição dentro da partida.
- RF-08.4 Organização por listas/categorias.

### RF-09 — Histórico de partidas · Fase 5
- RF-09.1 Histórico **apenas das partidas** (data, jogo, participantes, resultado).
- RF-09.2 **Sem** estatísticas persistentes por jogador, já que não há perfil.

### RF-10 — Presets / jogos configurados · Fase 3
- RF-10.1 Criar um preset escolhendo quais utilitários ficam habilitados (checkboxes).
- RF-10.2 Parametrizar cada utilitário dentro do preset (timer, placar, regras de turno etc.).
- RF-10.3 Salvar, editar, duplicar e excluir presets.
- RF-10.4 Escolher um preset ao iniciar a partida, ou montar uma configuração avulsa.
- RF-10.5 **Alterar a configuração durante a partida** (ex.: mudar o tempo do timer). A mudança vale para a partida em andamento; salvar no preset é opcional.
- RF-10.6 **Presets de exemplo:** o app já vem com alguns presets prontos, que o usuário pode editar, duplicar ou excluir.
- RF-10.7 **Compartilhar por QR code:** um aparelho exibe o QR code do preset e outro o importa pela câmera, sem precisar de rede.
  - O QR code carrega **apenas a configuração** (utilitários, parâmetros e funções secretas). Listas de palavras próprias **não** são incluídas.
  - Ao importar um preset com nome já existente, o app cria uma **cópia** (ex.: "Truco (2)").

## 5. Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF-01 | **100% offline (must have).** Nenhuma funcionalidade depende de internet. |
| RNF-02 | Plataformas: **Android e iOS**. |
| RNF-03 | Idioma: **somente português (PT-BR)** por ora. Textos devem ficar externalizados para facilitar i18n futura. |
| RNF-04 | Persistência **local** no aparelho (sessões, jogadores, sorteios, dados personalizados, presets, listas de palavras, histórico). |
| RNF-05 | Sem servidor, sem conta e sem coleta de dados. |
| RNF-06 | Usabilidade em mesa: botões grandes, alto contraste, leitura à distância e operação rápida ao passar o aparelho. |
| RNF-07 | *(Fase 2)* Manter a tela ligada enquanto houver sessão ativa em uso (wake lock). |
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

A entrega será **faseada**. Todas as fases rodam no modo **standalone** e **offline**.

| Fase | Entrega | Requisitos |
|---|---|---|
| **1. Lobby + Times + Dados** | Criar e retomar sessão, gerenciar jogadores, sortear times (aleatório, manual e restrições de formação), dados e cara ou coroa | RF-01 (exceto RF-01.3 e RF-01.8), RF-02 (exceto RF-02.3), RF-06.2, RF-06.5 a RF-06.12 |
| **2. Partida básica** | Turnos, placar, condição de vitória, empate, desfazer, resumo da sessão, tela ligada | RF-03, RF-05, RF-11, RF-01.8, RNF-07 |
| **3. Times ranqueados + Presets** | Ranking por jogo com base no placar, presets salvos, exemplos, QR code | RF-02.3, RF-10 |
| **4. Utilitários** | Timer, roleta, sorteio de quem começa | RF-04, RF-06.1, RF-06.3, RF-06.4 |
| **5. Jogos com segredo** | Funções secretas, banco de palavras, histórico de partidas | RF-07, RF-08, RF-09 |

**Dependência:** o modo ranqueado (Fase 3) depende dos resultados de partida registrados pelo placar (Fase 2).

**Futuro / despriorizado:** modo rede local, perfis persistentes de jogador, estatísticas por jogador, roteiros de jogos específicos, outros idiomas.

### 7.1 Fase 1 — Escopo e fluxo de telas

> Dados e cara ou coroa foram **antecipados da Fase 4 para a Fase 1** para viabilizar o uso solo (sessão com 1 jogador).

**Inclui:**
- Criar sessão e informar os jogadores (RF-01.1, RF-01.2).
- Adicionar, editar, remover e reordenar jogadores pelo menu principal (RF-01.2, RF-01.7).
- Sessão salva continuamente e retomada ao reabrir o app (RF-01.5, RF-01.6).
- Criar sessão com nome opcional (padrão: data e hora) (RF-01.1).
- Encerrar (arquivar) a sessão, consultar sessões arquivadas e excluí-las (RF-01.5).
- Várias sessões abertas, com troca da sessão ativa (RF-01.11).
- Mínimo de 1 jogador e nomes únicos (RF-01.9, RF-01.10).
- Último sorteio exibido no menu principal (RF-02.9).
- Sortear times nos modos aleatório e manual, definindo o número de times (2 ou mais) ou de jogadores por time, com aviso de divisão desigual e nomes fixos (RF-02.1, RF-02.2, RF-02.4, RF-02.6 a RF-02.8).
- Restrições de formação: fixar jogador em um time, sempre juntos, sempre separados, com aviso quando não for possível cumprir (RF-02.5).
- **Tela de dados e moeda** (d4, d6, d10, d20, d100, moeda e dados personalizados da sessão), com + / − por opção, combinação de tipos, criação, edição e exclusão de dados personalizados nomeados, botão "Jogar", tela de resultado com valores e soma e histórico da sessão, sem exigir animação (RF-06.2, RF-06.5 a RF-06.12).

**Fluxo:**

```
[Tela inicial]
   ├─ "Iniciar sessão" ──► [Nome da sessão (opcional) + cadastro de jogadores] ──► [Menu principal]
   ├─ "Retomar sessão" (se houver sessões abertas) ──► [Lista de sessões abertas] ──► [Menu principal]
   └─ "Sessões arquivadas" ──► [Lista de arquivadas] ──► [Consulta (somente leitura)] / "Excluir"

[Menu principal]   (exibe o último sorteio de times, se houver)
   ├─ "Sortear times" (2+ jogadores) ──► [Configurar sorteio] ──► (aviso se divisão desigual) ──► [Resultado dos times]
   │                                      (modo, nº de times,                                          │
   │                                       restrições salvas)                                          └─ "Voltar ao menu" ──► [Menu principal]
   ├─ "Dados e moeda" ──► [Tela de dados] ──► "Jogar" ──► [Resultado] ──► "Voltar" ──► [Tela de dados]
   │                       (+ / −, "Adicionar dado                    (valores + soma)    (seleção mantida)
   │                        personalizado",
   │                        "Histórico") ──► [Histórico da sessão]
   ├─ "Jogadores" (adicionar/editar/remover/reordenar)
   ├─ "Trocar sessão" ──► [Lista de sessões abertas]
   └─ "Encerrar sessão" ──► sessão arquivada ──► [Tela inicial]
```

**Regras do fluxo:**
- A tela de resultado do sorteio **exibe os times** e oferece **apenas "Voltar ao menu principal"**.
- Para sortear de novo, o usuário volta ao menu e entra novamente em "Sortear times". **Não há botão de ressortear na tela de resultado.**
- O último resultado de sorteio fica salvo na sessão e aparece no menu principal.

### 7.2 Fase 2 — Regras confirmadas

> Decisões confirmadas em 2026-12-03 durante a implementação da partida (RF-03, RF-05, RF-11, RF-01.7).

- **Uma partida ativa por sessão.** Para começar outra, a partida em andamento precisa ser encerrada.
- **Pular (RF-03.3):** quem tem a vez abre mão dela e não joga. A vez vai para o próximo no sentido atual.
- **Rodadas (RF-05.2):** a rodada é fechada **manualmente**, por um botão. Não há fechamento automático quando todos jogam. *(Comportamento a validar no celular.)*
- **Jogador que sai no meio da partida (RF-01.7):** sai da ordem de turnos sem contar como eliminação e **continua no placar com os pontos congelados**.
- **Jogador que chega no meio da partida (RF-01.7):** entra no fim da ordem (ou no fim do time escolhido) e pode começar com **pontos iniciais digitados** (padrão zero). Sem pontuação negativa, um valor abaixo de zero vira zero.
- **Rodízio interno por time (RF-03.5):** um jogador eliminado sai do time. O time que fica sem jogadores sai da partida.

## 8. Itens em aberto / decisões futuras

1. **Modo rede.** Arquitetura a definir. A hipótese mais coerente com o requisito offline é o celular-host rodar um servidor local (HTTP/WebSocket) e servir uma **página web** (React), para que os outros entrem pelo navegador sem instalar o app. Um servidor "na web" (internet) conflita com o RNF-01. Risco técnico: precisa validar uma biblioteca de servidor embutido para React Native (ver §6).
2. **Entrada na sessão em rede.** QR code, código de sala, descoberta automática (mDNS) ou hotspot. Pendente de definição.
3. **Ranqueamento.** Critérios definidos (RF-02.3.1). Falta definir os pesos padrão da combinação e como tratar um jogador que entrou no meio da sessão sem histórico naquele jogo.
4. **Base inicial de palavras.** Definir as categorias e o volume.
5. **Presets de exemplo.** Decidido que o app vem com presets prontos (RF-10.6). Falta definir quais jogos e as configurações de cada um.
6. **Identidade.** Nome do app e identidade visual.
