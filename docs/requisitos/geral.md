# Requisitos gerais — Auxiliar de Jogos em Grupo (mobile)

> Índice e registro de IDs (fase e status de cada requisito): [README.md](README.md)

---

## 1. Visão geral

Aplicativo mobile que **auxilia a condução de jogos presenciais em grupo** (tabuleiro, cartas ou jogos falados). Ele não é o jogo: é a "mesa de apoio". Divide times, organiza turnos, controla tempo, marca placar, sorteia, distribui funções secretas e fornece palavras.

- **Público:** grupos de amigos jogando juntos no mesmo local.
- **Escala:** de 1 (uso solo dos utilitários) até algumas dezenas de jogadores por sessão.
- **Hospedagem:** nenhuma no modo standalone, em que tudo roda localmente no aparelho. O modo online usa uma sala na nuvem que repassa mensagens sem guardar o jogo (RF-14.7), e a versão web (RF-15) é uma página estática.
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
2. **Jogadores:** nomes digitados na hora ou escolhidos entre os [perfis](funcionalidades/perfis.md) de quem já jogou (RF-18).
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
| RNF-05 | Sem conta e sem coleta de dados de quem joga. O único servidor é o Worker da versão web: a sala do modo online (RF-14) repassa mensagens e não guarda nada depois que fecha, e o registro de erros (RNF-13) guarda só detalhes técnicos das falhas, com opção de desligar. O feedback (RF-20) guarda só o que a pessoa escreve e decide enviar, com contato opcional. |
| RNF-06 | Usabilidade em mesa: botões grandes, alto contraste, leitura à distância e operação rápida ao passar o aparelho. As regras de tela (templates, botões, ícones, cabeçalho, diálogos e textos) ficam no [guia de interface](../interface.md), e o significado das cores no RNF-11. |
| RNF-07 | Manter a tela ligada enquanto houver sessão ativa em uso (wake lock). |
| RNF-08 | Suportar até algumas dezenas de jogadores por sessão sem degradação. |
| RNF-09 | **Versão visível.** A tela inicial mostra no rodapé a versão do app e o número do build (ex.: "v0.5.0 (build 12)"), para saber qual APK está instalado. Como a versão é escolhida e publicada está no [README](../../README.md#versionamento) *(decidido em 2026-12-06)*. |
| RNF-10 | **Novidades da versão.** Tocar na versão do rodapé da tela inicial abre a tela **Novidades**, com o que mudou em cada versão, da mais nova para a mais antiga, em linhas curtas escritas para quem usa o app. Na versão web, a tela também permite buscar atualizações (RF-15.8). A tela abre sozinha uma vez quando o app é aberto numa versão nova que traz linhas novas, com o selo "Novo" nas versões que a pessoa ainda não tinha visto; na primeira instalação ela não abre. O texto é o [CHANGELOG.md](../../CHANGELOG.md), e cada PR que muda o app traz a sua linha num fragmento, que o PR de release junta na versão nova ([README](../../README.md#versionamento)) *(decidido em 2026-12-06)*. |
| RNF-11 | **Identidade visual e tema.** A cor principal é um **azul** (claro `#1A73D9`, escuro `#1F6FD1`), e cada cor tem um significado só: **azul** é a ação principal ou um segredo coberto que a pessoa ainda não viu (já visto, fica cinza, e volta ao azul quando o segredo troca, *decidido em 2026-12-25*), **vermelho** encerra, apaga, elimina ("Errou" no palpite do Impostor) ou mostra erro, **âmbar** zera algo que dá para refazer (Zerar, Reiniciar o relógio de xadrez e a roleta), encerra sem registrar resultado (Encerrar sem vencedor) ou passa a vez sem ponto (Não acertou) e **verde** mostra resultado. Texto tem contraste de pelo menos 4,5:1 com o fundo nos modos claro e escuro. A letra do app é a **Fredoka**, que vem junto com ele e funciona sem internet; na web, o texto não espera por ela *(decidido em 2026-12-30)*. Jogadores e times têm cor de identificação em toda a sessão (RF-01.15, RF-05.14), e eles, a roleta, os dedos na tela e o gráfico da evolução do placar usam o mesmo conjunto de 8 **cores de jogador**, na mesma ordem. O ícone do app e a tela de abertura são um dado branco sobre o azul. A tela **Ajustes** tem a escolha de **Tema**: Automático (segue o aparelho, padrão), Claro ou Escuro; a escolha fica salva no aparelho e vale para o app inteiro. Temas além de claro e escuro ficam para o futuro *(decidido em 2026-12-08)*. |
| RNF-12 | **App parado não trabalha sem motivo.** Com uma tela aberta e sem toque, o app não repete tarefas (cronômetro, renderização, consulta ao banco, pedido à rede), para não esquentar o aparelho nem gastar bateria. Só um relógio em andamento atualiza a tela, e a sala online confere a conexão de vez em quando (RF-14.9). Um teste de ponta a ponta deixa as telas principais da versão web paradas e falha se alguma continuar trabalhando *(decidido em 2026-12-24)*. |
| RNF-13 | **Registro de erros.** Quando algo falha, o app guarda o erro no aparelho e o envia ao Worker da versão web, para ser investigado. O jogo não espera o envio, e sem internet o erro sai depois. **Na tela:** a tela que falhou mostra "Algo deu errado", um código curto (ex.: `E-7K2F`), "Tentar de novo" e a volta à tela inicial; erros iguais da mesma versão têm o mesmo código. Em DEV, o código distingue o commit. Falhas ao abrir ou salvar os dados também mostram o código. Erro fora de uma tela é enviado sem aviso. **O que vai:** código, tipo e mensagem do erro, as linhas do código que falharam, versão, commit (na web de DEV), plataforma, sistema ou navegador, tela e horário. Nomes, palavras, parâmetros do banco, ids e código de sala são retirados antes do envio, e o Worker repete a limpeza. O endereço de rede não é guardado. **Desligar:** em **Ajustes**, o aviso explica o envio e a opção "Enviar erros do app" vem ligada por padrão. Desligar também apaga o que ainda não saiu. **Lista:** fica em `/api/erros`, só com senha ([README](../../README.md#erros-do-app)), agrupada por código. Nos erros da web, a pilha aparece com o arquivo e a linha originais, para as 10 últimas versões em produção e os 10 últimos builds publicados em DEV *(decidido em 2026-12-28)*. No APK, a pilha fica como veio. Um erro some 90 dias depois da última vez, ou antes, se houver mais de 500. **Contra spam:** cada erro vai uma vez por abertura do app; o Worker só aceita o formato exato, com até 16 KB, e recusa envios de outros sites; o limite é de 10 pedidos por minuto por endereço e 100 no total, e, por dia, de 50 erros diferentes e 2.000 envios *(decidido em 2026-12-24)*. |

## 6. Arquitetura e tecnologias

A [seção de tecnologias do README](../../README.md#stack) lista as dependências e as opções de evolução. O alerta do timer usa a vibração do React Native e áudio do Expo (RF-04.3).

**Diretriz de arquitetura:** manter a lógica de jogo (turnos, placar, times, sorteios) em **TypeScript puro**, sem dependência de React Native. Isso facilita testes e permite reaproveitar a lógica na página web do modo online.

**Modo online:** os convidados usam a versão web do app (React Native Web, a mesma dos testes de ponta a ponta). A sala é um **Durable Object da Cloudflare** por código de sala, no mesmo Worker da versão web, via WebSocket, que repassa mensagens entre o host e os convidados (RF-14.7). Um servidor dentro do celular do host foi descartado: dependeria de bibliotecas nativas da comunidade, de *development build* e de permissões de rede local, e não funcionaria à distância.

## 7. Roadmap em fases

A entrega é **faseada**. As fases 1 a 6 rodam no modo **standalone** e **offline**; a fase 7 publica o app no navegador e a fase 8 acrescenta o modo online, opcional, que usa a página da versão web para os convidados. Os requisitos de cada fase e o status de cada um estão no [registro de IDs](README.md#registro-de-ids).

| Fase | Entrega | Status |
|---|---|---|
| **1. Lobby + Times + Dados** | Criar e retomar sessão, gerenciar jogadores, sortear times (aleatório e restrições de formação), dados e cara ou coroa | Implementada (em validação) |
| **2. Partida básica** | Turnos, placar, condição de vitória, empate, desfazer, resumo da sessão, tela ligada, resultado de jogo fora do app | Implementada (em validação) |
| **3. Jogo Impostor** | Primeiro jogo pronto: palavra secreta no passa e repassa, rodadas de dicas com timer, votação aberta ou fechada, pontos na sessão ([impostor.md](jogos/impostor.md)) | Concluída |
| **4. Utilitários** | Timer (por turno, por jogador, relógio de xadrez e na partida), roleta com ou sem reposição, sorteio de quem começa, contadores, dedos na tela | Implementada (em validação) |
| **5. Times ranqueados + Presets** | Ranking por jogo com base no placar, presets salvos, exemplos, QR code | Implementada (em validação) |
| **6. Novos jogos** | Dicionário de palavras, histórico de partidas, Local secreto como preset do Impostor ([local-secreto.md](jogos/local-secreto.md)), jogo Fodinha com vidas e apostas ([fodinha.md](jogos/fodinha.md)), jogo Quem sou eu? ([quem-sou-eu.md](jogos/quem-sou-eu.md)) | Implementada (em validação) |
| **7. Versão web** | App completo no navegador, instalável na tela inicial e offline, com publicação automática ([versao-web.md](funcionalidades/versao-web.md)) | Em desenvolvimento |
| **8. Modo online** | Sala online com QR code, segredos e votação do Impostor no aparelho de cada um, [Adivinhe a frase](jogos/adivinhe-a-frase.md), [Meu top 5](jogos/meu-top-5.md) e [campainha online](funcionalidades/campainha.md) ([modo-online.md](funcionalidades/modo-online.md)) | Implementada (em validação) |
| **9. Partida livre** | [Mesa personalizável](funcionalidades/mesa.md), contadores, resultados e regras de rodada | Implementada (em validação) |

**Dependências:** o Impostor (Fase 3) usa a persistência de partida, o placar da sessão, o desfazer e o resumo da Fase 2. O modo online (Fase 8) usa a versão web (Fase 7) como página dos convidados. O modo ranqueado (Fase 5) depende dos resultados de partida registrados pelo placar (Fase 2). Os presets (Fase 5) guardam a configuração dos utilitários (Fase 4), por isso vêm depois deles.

**Futuro / despriorizado:** outros idiomas.

## 8. Mapa de navegação

Telas que já existem no app. Cada jogo ou funcionalidade nova atualiza este mapa no mesmo PR; o fluxo detalhado de cada uma fica no arquivo dela.

```
[Tela inicial]
   ├─ "Nova sessão" ──► [Nome da sessão (opcional) + cadastro de jogadores] ──► [Menu principal]
   ├─ "Retomar sessão" (se houver sessões abertas) ──► [Lista de sessões abertas] ──► [Menu principal]
   ├─ "Sessões arquivadas" ──► [Lista de arquivadas] ──► [Consulta (somente leitura)] / "Excluir"
   ├─ Aviso de dados temporários (web) ──► [Confirmação para recarregar ou atualizar] ──► "Exportar cópia de segurança" no diálogo
   ├─ engrenagem ──► [Ajustes]
   │  ├─ "Cópia de segurança" (só na versão web) ──► [Exportar / Importar] ──► "Importar": confirmação ──► [Tela inicial]
   │  └─ "Enviar feedback" ──► [Enviar feedback] (mensagem e contato opcional) ──► "Tela inicial"
   └─ versão no rodapé ──► [Novidades] (abre sozinha uma vez depois de atualizar; na web, "Buscar atualizações", RF-15.8)

[Qualquer tela que falhe] ──► "Algo deu errado" com o código do erro (RNF-13) ──► "Tentar de novo" ou "Tela inicial"

[Faixa "DEV · commit · Novidades"] ──► [Novidades] (web de desenvolvimento)

[Menu principal]   (abas embaixo: Jogar, Ferramentas e Sessão; abre em Jogar)
   ├─ sem seta no topo; voltar do Android ou do navegador ──► "Sair da sessão?" ──► [Tela inicial]
   ├─ aba "Jogar" (um card com os jogadores, separados por time quando há sorteio)
   │  ├─ card do último sorteio: "Informar resultado" ──► [vencedor ou empate] ──► "Sortear novos times?" ──► [Configurar sorteio]
   │  ├─ "Continuar <jogo>" (um por partida em andamento; sem nome, "Continuar partida") ──► [Partida]
   │  ├─ "Partida offline" ──► [Partida offline] (já no último jogo da sessão; Partida livre, preset ou jogo pronto) ──► [Partida] (vez, placar, desfazer, vitória) ──► [Menu principal]
   │  │   jogo que já tem partida em andamento: "Continuar <jogo>" ──► [Partida]
   │  │   Partida livre ou preset ──► "Personalizar mesa" (componentes só em preset que já os tenha, RF-21.1)
   │  │   Fodinha 2 (preset, visibilidade em Presets) ──► [Partida] com componentes (RF-21.6)
   │  │   Partida livre: "Salvar como preset" (RF-10.10) abre o diálogo de nome e, ao confirmar, seleciona o novo preset
   │  │   preset mudado na tela: "Salvar no preset" (RF-10.11) atualiza o preset e continua na mesma tela
   │  │   na partida: atalhos dos utilitários selecionados, incluindo "Campainha" ──► [Utilitário]; "Ajustes" ──► [Ajustes da partida]
   │  │   na partida: ícone de gráfico no topo ──► [Evolução do placar] (gráfico e tabela por rodada); encerrada, mostra a colocação final
   │  │   mesa sem placar: ícone de tabela no topo ──► [Janela Rodadas] (RF-21.4)
   │  │   partida encerrada: "Desfazer fim da partida", se o mesmo jogo já estiver em andamento ──► "Abrir partida em andamento" ──► [Partida ativa]
   │  │   por time sem times sorteados: "Sortear times" ──► [Configurar sorteio] ──► [Resultado dos times] ──► "Voltar para Partida offline"
   │  ├─ "Partida online" ──► [Partida online] (Impostor e presets dele, Quem sou eu?, Stop, Palavra proibida, Funções secretas, Ordem Secreta, Adivinhe a frase, Meu top 5, Quem é mais provável? ou Mímica)
   │  │   sala fechada ou sem convidado conectado: "Abrir sala online" / "Ver sala online" ──► [Sala online]
   │  │   "Adivinhe a frase" ──► [Adivinhe a frase] (escrita, votação, adivinhação e revelação) ──► "Encerrar" ──► [Pérolas da partida] ──► [Menu principal]
   │  ├─ "Sortear times" (2+ jogadores) ──► [Configurar sorteio] (aleatório ou ranqueado) ──► (aviso se divisão desigual) ──► [Resultado dos times] ──► [Menu principal]
   │  ├─ Partida offline ou online com "Stop" (2+ jogadores; em andamento, "Continuar Stop") ──► [Stop] (categorias e tempo, letra, conferência, colocação final) ──► [Menu principal]
   │  ├─ Partida online com "Meu top 5" (sala aberta e 2+ jogadores; em andamento, "Continuar Meu top 5") ──► [Meu top 5] (tema, destinatário e tempo, escrita, vez, revelação, colocação final) ──► [Menu principal]
   │  ├─ Partida online com "Quem é mais provável?" ──► [Configuração] ──► [Escrita das perguntas] ──► [Votação] ──► [Resultado] ──► [Menu principal] ou "Jogar de novo"
   │  │   "Banco de perguntas" ──► [Perguntas próprias] ──► [Criar ou editar pergunta]; em andamento, "Continuar Quem é mais provável?" ──► [Escrita das perguntas] ou [Votação]
   │  ├─ "Sortear personagens" ──► [Sortear personagens] (lista, repetição, quem participa; resultado na mesma tela, "Sortear de novo")
   │  │   ├─ "Nova lista" / "Editar lista" / "Informar na lista" ──► [Lista de personagens] (uma linha por jogador, prévia, "Compartilhar", "Excluir lista")
   │  ├─ Partida offline ou online com "Palavra proibida" (4+ jogadores, ou 3+ na online, sem times; em andamento, "Continuar Palavra proibida") ──► [Palavra proibida] (times, categoria e tempo, vez, conferência, colocação final) ──► [Menu principal]
   │  │   "Sortear times" ──► [Configurar sorteio] ──► [Resultado dos times] ──► "Voltar para Palavra proibida"
   │  ├─ Partida online com "Mímica" (sala aberta e 4+ jogadores, ou 3+ sem times; em andamento, "Continuar Mímica") ──► [Mímica] (times, palavras, tempo e fim da partida, vez, conferência, colocação final) ──► [Menu principal]
   │  │   "Sortear times" ──► [Configurar sorteio] ──► [Resultado dos times] ──► "Voltar para Mímica"
   │  ├─ Partida offline ou online com "Funções secretas" (2+ jogadores; em andamento, "Continuar Funções secretas") ──► [Funções secretas] (funções e quantidades, distribuição em segredo, funções de todos) ──► [Menu principal]
   │  ├─ "Continuar Impostor" (se houver partida do Impostor em andamento) ──► [Partida do Impostor] ──► [Menu principal]
   │  └─ Partida offline ou online com "Impostor" (3+ jogadores), configurado ali ──► "Começar Impostor" ──► [Palavra do mestre, rodada de palavras ou sorteio do dicionário] ──► [Distribuição secreta com confirmação de entrega no passa e repassa]
   │      ──► [Rodada de dicas] ──► [Votação aberta ou fechada] ──► [Eliminação] ──► [Resultado] ──► "Jogar de novo" (a mesma configuração) ou "Voltar ao menu" ──► [Menu principal]; ícone do topo ◄──► [Placar do Impostor]
   │      Histórico de partidas (aba Sessão) com partida do Impostor: "Placar do Impostor" ──► [Placar do Impostor] (pontos, palavras restantes, "Nova rodada de palavras")
   │      (fluxo completo em jogos/impostor.md)
   │      Partida offline ou online com um preset do Impostor, como o "Local secreto" (RF-10.9, LOC-09) ──► a mesma configuração, já preenchida ──► "Começar <preset>" ──► [Distribuição secreta]
   ├─ Partida offline com "Fodinha" ou preset dela (2+ jogadores) ──► vidas iniciais e modo ──► "Começar Fodinha" ou "Começar <preset>" ──► [Fodinha] (vidas e apostas, "Fechar rodada", "Desfazer")
   │      ├─ ícone de tabela no topo ──► [Rodadas da Fodinha]
   │      ├─ "Ajustes" ──► diálogo de contabilização de vidas
   │      ├─ "Fechar rodada" (automático) ──► diálogo de apuração
   │      └─ "Encerrar Fodinha" ──► [Menu principal] (o resultado vai para o histórico); em andamento, a aba Jogar mostra "Continuar Fodinha"
   ├─ Partida offline ou online com "Quem sou eu?" (2+ jogadores) ──► personagens e timer ──► "Começar Quem sou eu?" ──► [Quem sou eu?] (escrita, distribuição, vez, colocação final) ──► [Menu principal]
   │      em andamento, as duas partidas e a aba Jogar mostram "Continuar Quem sou eu?"
   ├─ Partida offline ou online com "Ordem Secreta" (3+ jogadores; em andamento, "Continuar Ordem Secreta") ──► [Ordem Secreta] (tema, números secretos, ordenação, revelação, resultado do grupo) ──► [Menu principal]
   ├─ aba "Ferramentas"
   │  ├─ "Dados e moeda" ──► [Tela de dados] ──► "Jogar" ──► [Resultado] ──► seta do topo ──► [Tela de dados]
   │  │                       ├─ com a sala online: "Cada um rola" ──► [Resultado], onde cada convidado rola no próprio aparelho; "Pedir a…" ──► "Quem vai rolar?" ──► [Resultado], à espera da pessoa (RF-06.17)
   │  │                       ├─ "Adicionar dado personalizado" ──► [Dado personalizado]
   │  │                       └─ ícone de histórico no topo ──► [Histórico de dados]
   │  ├─ "Roleta" ──► [Roleta] (jogadores, letras ou listas) ──► "Girar" ──► resultado na mesma tela
   │  │                ├─ com a sala online: "Pedir a um jogador" ──► "Quem vai girar?" ──► espera na mesma tela (RF-06.17)
   │  │                ├─ "Nova lista" / "Editar lista" ──► [Lista da roleta]
   │  │                └─ ícone de histórico no topo ──► [Histórico da roleta]
   │  ├─ "Timer" ──► [Timer] (por turno; por jogador ou relógio de xadrez: "Começar relógio" ──► [Relógio] ou [Relógio de xadrez], que volta para [Timer])
   │  │           "Por time" sem sorteio ──► "Sortear times" ──► [Configurar sorteio] ──► [Resultado dos times] ──► "Voltar para o Timer"
   │  ├─ "Contadores" ──► [Contadores] ──► "Novo contador" / editar ──► [Contador]
   │  │                   "Por time" sem sorteio ──► "Sortear times" ──► [Configurar sorteio] ──► [Resultado dos times] ──► "Voltar para o contador"
   │  ├─ "Dedos na tela" ──► [Dedos na tela]
   │  ├─ "Campainha" ──► [Campainha]; com a sala online aberta, "Cada um no seu celular" ou "Só neste celular" no topo
   │  ├─ "Palavras" ──► [Palavras] (categoria, proibidas) ──► "Sortear palavra" ──► "Segure para ver a palavra" ──► "Deslize para a próxima palavra"
   │  │     com a sala online: "De quem é a vez" ──► "Sortear palavra" ──► a palavra abre no aparelho da pessoa ──► "Passar a vez" ("Mostrar neste celular" traz para o host)
   │  │   "Escritas pelo grupo" ──► "Escrever palavras" ──► passar o celular e guardar as palavras de cada jogador ──► "Sortear palavra" ──► "Nova rodada de palavras" quando o banco esgotar
   │  ├─ "Presets" ──► [Lista de presets] ──► "Novo preset" (tipo: Partida livre, Impostor ou Fodinha) / tocar num preset ──► [Editar preset] ("Duplicar", "Excluir"; "Personalizar mesa" ──► "Adicionar componente" / "Usar exemplo", RF-21)
   │  │                 │                                          └─ "Compartilhar por QR code" ──► [QR code do preset]
   │  │                 └─ "Importar por QR code" ──► [Câmera] ──► [Editar preset] (o importado)
   │  └─ "Dicionário" ──► [Categorias] ──► tocar numa categoria ──► [Palavras da categoria] ──► tocar numa palavra ──► [Editar palavra]
   │                           │                                        ├─ "Compartilhar" ──► [Texto para compartilhar]
   │                           │                                        ├─ "QR code" ──► [QR code da categoria] (ou aviso se for grande demais)
   │                           │                                        └─ "Excluir categoria"
   │                           ├─ "Adicionar palavras" ──► [Colar uma por linha]
   │                           │                            └─ "Ler QR code" ──► [Câmera] ──► [Colar uma por linha] (com o texto lido)
   │                           ├─ "Compartilhar tudo" ──► [Texto para compartilhar]
   │                           └─ "Restaurar lista inicial"
   └─ aba "Sessão"
      ├─ "Jogadores" (adicionar/editar/remover/reordenar; "Ordenar": por colocação, alfabética, aleatória ou por cadastro)
      ├─ "Perfis" ──► [Lista de perfis] ──► tocar num perfil ──► [Perfil] (nome, estatísticas, "Excluir perfil")
      │                                                              └─ "Juntar com outro perfil" ──► [Juntar perfis] ──► "Juntar" ──► [Perfil]
      ├─ "Sala online" ──► [Sala online] ──► "Quem é você?" ──► "Abrir sala" ──► código, QR code e jogadores conectados ("Desconectar") ──► "Escolher o jogo" (com alguém conectado) ──► [Partida online]
      │                    "Fechar sala" ──► [Sala online], para abrir outra
      │                    "Trocar host" ──► "Convidar" ──► convidado aceita ──► [Sala do convidado] (o host anterior, já com o próprio nome)
      ├─ "Histórico de partidas" ──► [Histórico] (partidas da sessão, filtro "Jogo"; com Impostor, "Placar do Impostor"; tocar numa partida de Adivinhe a frase ──► [Pérolas da partida]; tocar numa partida de Quem é mais provável? ──► [Resultado])
      ├─ "Trocar sessão" ──► [Lista de sessões abertas]
      ├─ "Sair da sessão" ──► [Tela inicial] (a sessão continua aberta)
      └─ "Encerrar sessão" ──► sessão arquivada ──► [Resumo da sessão]
```

Convidado do modo online, pelo navegador de outro aparelho (RF-14.3), sem as telas acima:

```
Link do QR code (/s/<código>) ──► [Sala do convidado]: "Quem é você?" ──► nome da lista, ou "Seu nome" + "Entrar" ──► "Aguardando o host"
Endereço /s ──► [Entrar na sala]: código ──► "Entrar" ──► [Sala do convidado]
[Sala do convidado] ──► telas do jogo em andamento (Impostor: papel, rodada, votação, palpite do impostor, eliminação e resultado; Adivinhe a frase; Meu top 5; Quem é mais provável?; Stop; Palavra proibida; Mímica; Funções secretas; Ordem Secreta; Palavras) ──► "Aguardando o host"
[Sala do convidado] ──► Dados e moeda, Roleta, times ou personagens sorteados, enquanto o host está na tela deles ──► "Aguardando o host"
[Sala do convidado] ──► "Aguardando o host" (host caiu fora de um jogo; no jogo, a tela continua com um aviso) · "Aparelho desconectado" ──► "Entrar de novo"
[Sala do convidado] ──► "Sala encerrada", "Sala não encontrada" ou "Você saiu da sala" ──► "Digitar o código" ──► [Entrar na sala]
[Sala do convidado] ──► vez, cronômetro e placar da Partida livre aberta pelo host, ou pontos do Impostor
[Sala do convidado] ──► "Esta página está desatualizada" ──► atualiza sozinha, ou "Atualizar" ──► [Sala do convidado]
[Sala do convidado] ──► "Quer assumir a sala?" ──► "Aceitar" ──► [Menu principal], agora como host
[Sala do convidado] ──► "Aguardando o host" ──► "Editar nome" ──► diálogo do nome ──► "Salvar"
[Sala do convidado] ──► seta "Sair da sala" ──► confirmação com aviso de como voltar ──► "Sair" ──► "Você saiu da sala" ──► "Ir para a tela inicial" ──► [Tela inicial]
```


## 9. Itens em aberto / decisões futuras

Itens que valem para o app todo. Os de uma funcionalidade ficam no arquivo dela.

1. **Identidade.** Confirmar o nome para a publicação. Ícone, cores e temas seguem RNF-11.
