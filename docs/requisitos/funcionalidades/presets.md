# Presets / jogos configurados

> Requisitos: RF-10 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Conjuntos salvos de [componentes da mesa](mesa.md) e utilitários habilitados e seus parâmetros, ou a configuração do Impostor ou da Fodinha, reutilizáveis entre sessões e compartilháveis por QR code.

## RF-10 — Presets / jogos configurados
- RF-10.1 Criar um preset com o **nome do jogo**, a configuração da partida e os utilitários habilitados (checkboxes). Cada utilitário habilitado (dados e moeda, roleta, timer, contadores, dedos na tela, palavras, campainha) vira um **atalho** na tela da partida. O atalho Palavras abre com a origem e a quantidade por jogador salvas no preset (RF-08.8).
- RF-10.2 Parametrizar o preset: tudo o que a "Nova partida" configura (unidade do turno, ordem inicial, regras de turno, timer por turno, placar, condição de vitória, empate) e os **pesos do ranking** (vitórias, posição final e pontos, de 0 a 3 cada, RF-02.3.1).
- RF-10.3 Salvar, editar, duplicar e excluir presets. O nome é obrigatório e único (sem diferenciar maiúsculas e acentos). A cópia ganha o próximo número livre (ex.: "Truco (2)"). Excluir um preset não apaga as partidas jogadas com ele.
- RF-10.4 Escolher um preset ao iniciar a partida, ou começar uma **"Partida livre"**. O preset preenche o nome do jogo e a configuração da "Nova partida", incluindo a seleção em **"Atalhos na partida"**. O que for mudado ali vale só para aquela partida, a não ser que se toque em "Salvar no preset" (RF-10.11). A Partida livre não usa componentes (RF-21.1) nem é um preset (existe mesmo sem nenhum preset salvo) e as regras padrão dela são por jogador, com fim manual e **Dados e moeda** marcado como atalho (RF-10.16). Depois dos presets, o seletor oferece os jogos prontos (RF-10.14). Um preset do Impostor (RF-10.9) aparece entre os presets.
- RF-10.5 **Alterar a configuração durante a partida:** o botão **"Ajustes"** na partida muda a exibição da ordem (RF-03.9), o timer por turno (ligar, desligar, tempo), a meta de vitória (pontos ou rodadas) e a opção de alterar a pontuação ao fechar rodada (RF-05.13). A mudança vale para a partida em andamento; a caixa **"Salvar também no preset"** leva a mudança para o preset de onde a partida veio.
- RF-10.6 **Presets de exemplo:** o app já vem com presets prontos, que o usuário pode editar, duplicar ou excluir:
  - **Truco:** sem turno (RF-03.8), placar por time, até 12 pontos.
  - **Tranca:** por time, até 3000 pontos, aceita pontuação negativa.
  - **Copas:** por jogador, menor pontuação vence, acaba quando alguém chega a 100.
  - Truco, Tranca e Copas vêm com "Alterar pontuação ao fechar rodada" (RF-05.13) ligado. Quem já tinha o app ganha a opção só nos que ainda estavam como o exemplo; um preset editado fica como está.
  - **Mímica:** por time com rodízio interno, timer de 60 s que passa a vez, até 10 pontos, pergunta se o time acertou (1 ponto, RF-05.12) e oferece fechar a rodada (RF-03.10). Vem com o atalho **Palavras** (RF-08.8) marcado. Quem já tinha o app ganha o atalho só se o preset ainda estava como o exemplo.
  - **Local secreto:** preset do Impostor (RF-10.9) com a configuração do [LOC-09](../jogos/local-secreto.md#loc-09--preset-local-secreto).
  - **Fodinha 2:** mesa de exemplo (RF-21.6), desmarcada por padrão (RF-10.8). Se já houver um preset com esse nome, ele permanece como está.
- RF-10.7 **Compartilhar por QR code:** um aparelho exibe o QR code do preset ("Compartilhar por QR code" no editor) e outro o importa pela câmera ("Importar por QR code" na lista de presets), sem precisar de rede, com a ressalva de leitura na web descrita em [RF-15.5](versao-web.md). Um QR code com a configuração fora do formato é recusado, sem gravar nada. Depois de importar, o app abre o preset novo no editor.
  - A câmera só é pedida na tela de importar. Se a permissão estiver bloqueada, o app explica e oferece abrir as configurações do celular.
  - Um QR code que não é de preset mostra um aviso e a câmera continua lendo.
  - O QR code carrega **apenas a configuração** (utilitários, parâmetros e funções secretas). Listas de palavras próprias **não** são incluídas.
  - A importação ignora atalhos que a versão instalada não conhece e mantém os demais.
  - Ao importar um preset com nome já existente, o app cria uma **cópia** (ex.: "Truco (2)").
  - O preset do Impostor (RF-10.9) vai num formato próprio, que uma versão antiga do app recusa como "não é de preset" em vez de importar como partida com placar. O mestre nunca vai no QR code. A duração "Dinâmica" (IMP-01.10) vai como "Várias rodadas" com uma marca a mais, para que uma versão antiga a leia como "Várias rodadas".
- RF-10.8 **Escolher quais jogos aparecem em "Nova partida":** na tela "Presets" (aba Ferramentas do menu da sessão), o quadro "Aparecem ao começar uma partida" tem uma caixa por preset e caixas para "Impostor", "Fodinha", "Quem sou eu?", "Stop", "Palavra proibida" e "Funções secretas". A escolha vale na Partida offline e na online (RF-10.14). Adivinhe a frase, Meu top 5 e Mímica aparecem sempre na online. A visibilidade do Impostor é independente da do Local secreto e dos demais presets. A seleção vale para todas as sessões e persiste ao reabrir o app. Na Partida offline, a Partida livre aparece sempre. Se o jogo escolhido deixar de estar disponível, a seleção volta para o jogo em que a tela abre (RF-10.15). Um preset desmarcado some da escolha em "Nova partida", mas continua salvo e editável na lista. Presets novos, cópias e importados nascem marcados.
- RF-10.9 **Preset do Impostor:** ao criar um preset, a escolha **"Tipo"** oferece "Partida livre" (RF-10.1, RF-10.2 e RF-21), **"Impostor"** ou **"Fodinha"** (RF-10.12). O tipo não muda depois de criado.
  - O preset do Impostor guarda a configuração do jogo (IMP-01.1 a IMP-01.7, IMP-01.10 a IMP-01.12): origem da palavra, categoria do dicionário, duração, número de impostores, dica, palpite, votação, timer, pontos e lista de palavras possíveis. Não tem pesos do ranking nem atalhos, porque o Impostor não entra no ranking.
  - O **mestre** não fica no preset: depende de quem está na sessão e é escolhido na Nova partida.
  - O número de impostores vai até 2 na rodada única e até 5 em várias rodadas; ao começar, é ajustado aos jogadores (IMP-01.2).
  - Em "Nova partida", o preset fica disponível a partir de **3 jogadores**, ou **4** se a lista de palavras possíveis (IMP-01.12) estiver ligada; com menos, fica desabilitado (RF-10.13). Escolhido, a tela mostra a configuração do Impostor (IMP-01.8) preenchida com o preset e o botão **"Começar <nome do preset>"**. O que mudar ali vale só para essa partida, a não ser que se toque em "Salvar no preset" (RF-10.11).
  - Começar por um preset **não troca** a última configuração do Impostor (IMP-01.9). A partida, o "Continuar Impostor" e o placar são os do Impostor.
- RF-10.10 **Salvar a Partida livre como preset:** em "Nova partida" com "Partida livre", o campo **"Nome da partida"** identifica o jogo no ranking. **"Salvar como preset"** abre um diálogo com esse nome, que pode ser preenchido ou editado. **"Cancelar"** preserva a configuração e o nome originais. **"Criar preset"** usa o nome informado e a configuração da tela, incluindo os atalhos selecionados, com os pesos do ranking padrão. Sem nome, ou com um nome que já existe, a tela avisa e não salva. Depois de salvar, a escolha "Começar de" passa para o preset novo e a partida que começar vem dele.
- RF-10.11 **Salvar as mudanças no preset pela Nova partida:** com um preset escolhido em "Nova partida" (de placar, do Impostor ou da Fodinha), o botão **"Salvar no preset"** aparece antes do botão de começar **só se a configuração da tela for diferente da do preset**. A seleção de atalhos conta como mudança nos presets de placar. O botão grava a configuração da tela no preset (o nome e os pesos do ranking continuam), e a tela avisa "Preset <nome> atualizado". No Impostor, o mestre não conta como mudança e não vai para o preset. Sem tocar no botão, as mudanças valem só para aquela partida (RF-10.4).
- RF-10.12 **Preset da Fodinha:** guarda as vidas iniciais e o modo de contabilização (FOD-01, FOD-02.5). Pode ser editado, duplicado, excluído e compartilhado em formato de QR próprio. Fica disponível a partir de 2 jogadores (RF-10.13) e some enquanto houver uma Fodinha em andamento. O botão **"Começar <nome do preset>"** usa a configuração da tela. A visibilidade de cada preset independe da opção Fodinha.
- RF-10.13 **Jogo que pede mais jogadores:** no seletor "Jogo" da "Nova partida" e nos botões da aba Jogar, o jogo que pede mais jogadores do que a sessão tem aparece **desabilitado**, com o motivo escrito, ex.: "Precisa de 4 jogadores. Faltam 2." O leitor de tela lê o motivo junto com o nome. Com jogadores suficientes, ele fica habilitado sem sair da tela. Continua oculto o jogo desmarcado em Presets (RF-10.8). O mínimo de cada jogo fica no arquivo dele.
- RF-10.14 **Partida offline e Partida online:** a "Nova partida" são dois botões na aba Jogar, e todo jogo começa por um deles. Nos outros requisitos, "Nova partida" quer dizer a tela em que o jogo aparece.
  - **"Partida offline"** ("Um celular para todos"): Partida livre, presets, Impostor, Fodinha, Quem sou eu?, Stop, Palavra proibida, Funções secretas e [Ordem Secreta](../jogos/ordem-secreta.md).
  - **"Partida online"** ("Cada um no próprio celular"): os jogos com suporte interativo ao modo online (RF-14.12), que são o Impostor e os presets dele, Quem sou eu?, Stop, Palavra proibida, Funções secretas, Ordem Secreta, Adivinhe a frase, Meu top 5 e [Mímica](../jogos/mimica.md).
  - Os jogos aparecem em cartas pequenas, cada uma com o ícone e o nome, e a escolhida fica azul. Os presets do usuário têm um ícone comum; Truco, Tranca, Copas, Mímica e Local secreto têm o próprio.
  - Um jogo com os dois modos aparece nas duas telas, com a mesma configuração. Na offline, ele tem um ícone no canto da carta, com a legenda "Também tem na Partida online" embaixo da lista. **Cada tela só começa partidas do próprio modo** (RF-14.16), e o modo vale para a partida toda. Se o jogo escolhido já tem uma partida no outro modo, a tela diz isso e oferece continuar essa partida, em vez de começar outra.
  - No topo da Partida online fica a situação da sala: o código e quantos convidados estão conectados, ou "A sala está fechada". Com a sala fechada, dá para ver e configurar os jogos, e o botão de começar dá lugar a **"Abrir sala online"**, que leva à [Sala online](modo-online.md); ao voltar, o jogo continua escolhido. Com a sala aberta, mas sem nenhum convidado conectado ou enquanto ela reconecta, a tela diz o que falta e o botão vira **"Ver sala online"**.
  - As duas seguem o T2 do [guia de interface](../../interface.md), com o botão de começar no rodapé fixo.
- RF-10.15 **Abrir no último jogo:** a Partida offline e a online abrem com o último jogo começado na sessão, por qualquer uma das duas, já escolhido e com a configuração dele: a do preset, ou a última usada nos jogos que a guardam (ex.: IMP-01.9). Só escolher um jogo, sem começar, não conta. Se ele ainda está em andamento, a tela oferece "Continuar <jogo>".
  - Sem jogo começado, ou se o último não está naquela tela, a offline abre na Partida livre e a online, no primeiro jogo que dá para jogar. Também vale para um jogo escondido em Presets (RF-10.8), um preset excluído ou um jogo que pede mais jogadores (RF-10.13).
- RF-10.16 **Resumo das regras:** na Partida livre, nos presets de placar da Partida offline e no editor desses presets, as regras aparecem num resumo, como "Por jogador · maior vence · fim manual", com o timer por turno, se ligado, e os atalhos embaixo. O placar só entra no resumo quando não acompanha a vez ("Sem turno · placar por time"). Os ajustes ficam recolhidos em **"Personalizar mesa"**. A Partida livre descarta a mesa das últimas regras salvas, preservando os demais ajustes; a exibição do editor de componentes segue RF-21.1. O nome fica fora do recolhido. Os pesos do ranking aparecem apenas com placar. Com uma meta inválida, as regras ficam abertas até ela ser corrigida.
  - A Partida livre abre com as **regras da última** começada na sessão, inclusive a ordem inicial, o timer e os atalhos. O nome fica em branco, para os pontos não irem para o ranking do jogo errado. Ajustar sem começar, ou mudar os Ajustes durante a partida (RF-10.5), não conta.
  - **"Voltar às regras padrão"** aparece na Partida livre quando as regras são diferentes das padrão (RF-10.4).

## Regras confirmadas

- 2026-12-30 (Yuiti, plano do visual “Peças”): os jogos aparecem em grade com ícone (RF-10.14).
- 2026-12-24 (Yuiti, #360): as regras da partida ficam resumidas, com um botão que abre todos os ajustes de uma vez, na Partida livre e nos presets. A Partida livre lembra as últimas regras da sessão (RF-10.16).
- 2026-12-24 (Yuiti, #353): a Partida offline e a online abrem no último jogo jogado na sessão (RF-10.15).
- 2026-12-24 (Yuiti): a Partida offline só começa partidas offline, e a Partida online só partidas online (RF-10.14, RF-14.16).
- 2026-12-24 (Yuiti): um ícone com legenda marca o que também tem versão online, na aba Ferramentas (RF-01.13) e na Partida offline (RF-10.14).
- 2026-12-24 (Yuiti): a Nova partida se divide em Partida offline e Partida online (#321). Stop, Palavra proibida, Funções secretas e Meu top 5 saem da aba Jogar e entram nelas (RF-10.14).
- 2026-12-24 (Yuiti): os jogos que pedem mais jogadores aparecem desabilitados, dizendo quantos faltam, em vez de sumir (RF-10.13).
Decisões de 2026-12-05 (Yuiti):
- Os presets valem para **todas as sessões**. Ficam em **"Presets"**, no fim da aba Ferramentas do menu da sessão (RF-01.13), e são escolhidos em "Nova partida".
- Os presets de exemplo são os do RF-10.6.
- O QR code (RF-10.7) usa a câmera, uma dependência nativa: precisa de APK novo.

Decisões de 2026-12-06 (Yuiti):
- A opção sem preset da "Nova partida" se chama **"Partida livre"** (fim manual, atalho de dados). O preset de exemplo com esse nome saiu do app; as partidas já jogadas com ele continuam no histórico.
- O Truco de exemplo é "Sem turno" (RF-03.8).
- A escolha dos presets visíveis (RF-10.8) fica na tela "Presets".

Decisões de 2026-12-10 (Yuiti):
- O preset ganha o tipo "Impostor" (RF-10.9), editável na tela "Presets". O Local secreto deixa de ser um atalho fixo e vira um preset de exemplo, que dá para editar, duplicar e excluir.
- Começar por um preset do Impostor não troca a última configuração do Impostor.
- Preset do Impostor com a lista de palavras possíveis pede 4 jogadores; os outros, 3.
- "Salvar no preset" na Nova partida (RF-10.11) vale para todos os presets, inclusive os do Impostor, e só aparece se algo mudou.
- A Partida livre ganha "Salvar como preset" antes de "Começar partida" (RF-10.10).

Decisões de 2026-12-14 (Yuiti, #149):
- O nome do preset pode ser alterado antes de confirmar a criação em Nova partida.
- A Partida livre fica sempre visível. Os demais jogos têm opções de exibição independentes, inclusive Impostor e Local secreto. A Fodinha também aceita presets.

Decisões de 2026-12-15 (Yuiti, #165):
- Truco, Tranca e Copas de exemplo vêm com "Alterar pontuação ao fechar rodada" (RF-05.13) ligado, também para quem já tinha o app, desde que o preset não tenha sido editado. A Mímica fica como está: o "acertou?" (RF-05.12) já cobre esse uso.

Decisão de 2026-12-15 (Yuiti, #166):
- A Campainha entra nos atalhos de partidas com placar. A Nova partida permite escolher os atalhos e gravá-los com "Salvar como preset" ou "Salvar no preset".

Decisão de 2026-12-24 (Yuiti):
- A Mímica de exemplo vem com o atalho Palavras (RF-08.8) ligado.
