# Guia de interface

> Regras de tela do app: templates, botões, ícones, cabeçalho, diálogos e textos. Objetivo de usabilidade: [RNF-06](requisitos/geral.md#5-requisitos-não-funcionais). Significado e valores das cores: [RNF-11](requisitos/geral.md#5-requisitos-não-funcionais) e `src/constants/theme.ts`.

Tela nova segue um dos templates abaixo. O arquivo da funcionalidade diz só qual template a tela usa e o que ela tem de próprio (ex.: "Roleta: T2, ação principal Girar"), sem repetir estas regras. Mudou uma regra? Atualize este guia no mesmo PR. *(Guia aprovado com o Yuiti em 2026-12-08.)*

## Estrutura de toda tela

Toda tela tem três faixas:

| Faixa | O que vai nela | Como fazer |
|---|---|---|
| **Cabeçalho** | Seta de voltar, título de até 3 palavras e até 2 ícones à direita (3 nos jogos) | `Stack.Screen`; ícone com `HeaderIconButton` |
| **Corpo** | O conteúdo, rolável, com largura máxima | `ScrollView` com `...ScreenContent` no `contentContainerStyle` |
| **Rodapé fixo** (opcional) | A ação principal, ao alcance do polegar, e no máximo uma linha de ações médias | `ScreenFooter` |

Item que não existe mais (link antigo, já excluído) mostra `NotFound`. Formulário fica dentro de `KeyboardAvoidingScreen`.

## Templates

### T1. Menu

Tela inicial e menu da sessão.

**Tela inicial** *(decidido em 2026-12-29; desenho, em 2026-12-30)*

- **Cabeçalho:** só a engrenagem de **Ajustes** à direita, com `HeaderIconButton` e nome acessível “Ajustes”.
- **Corpo:** o desenho de um dado e duas fichas (`HomePieces`), feito no próprio código, sem imagem, e o título “Auxiliar de Jogos” centralizado. O subtítulo termina com um asterisco. Logo abaixo, uma piada em letras pequenas e minúsculas começa com o mesmo asterisco. O app sorteia a piada a cada abertura e a mantém ao trocar o tema ou voltar à tela inicial. **Nova sessão** é o botão `primary`. Se houver sessões abertas, **Retomar sessão** aparece em `secondary`. **Sessões arquivadas** é uma linha de navegação com ícone de arquivo, divisórias e seta (`ListRow`).
- **Rodapé:** versão e rótulo **Novidades** em um único alvo de toque que abre Novidades (RNF-09, RNF-10).
- **Tela baixa:** o desenho encolhe e, na muito baixa, some; o corpo rola e o título mantém espaço para o texto, acima dos botões.

**Menu da sessão**

- **Cabeçalho:** nome da sessão, sem seta (sair é pelo botão “Sair da sessão”, RF-01.14).
- **Corpo:** os destinos são **cartas de baralho** (`MenuCard`), com o ícone grande no meio e repetido em dois cantos *(decidido em 2026-12-30)*:
  - **Partida offline** e **Partida online** são cartas azuis, maiores e inclinadas, lado a lado;
  - ferramentas, listas do app e as telas da aba Sessão são cartas brancas (azul-acinzentadas no escuro) numa grade (`MenuCardGrid`): três por linha, duas em tela estreita, com letra aumentada ou na aba Sessão, quatro em tela larga.
- **Ações** continuam em forma de ficha: “Continuar <jogo>” em `primary`, acima das cartas; sorteios, trocar e sair da sessão em `secondary`. Uma ação que encerra fica por último, em `danger`.
- **Jogadores** na aba Jogar: um cartão com o **peão** (um círculo na cor do jogador com a inicial) ao lado do nome, em duas colunas (`PlayerList`). Com sorteio de times, o mesmo cartão mostra um time ao lado do outro, dois por linha (`TeamColumns`). Em tela muito estreita ou com a letra do aparelho aumentada, vira uma coluna só *(decidido em 2026-12-30)*.
- **Legenda de online:** depois dos botões ou das cartas a que se refere.
- **Rodapé:** abas do menu da sessão.

### T2. Ferramenta

Dados e moeda, Roleta, Contadores, Dedos na tela, Campainha, Palavras, Timer (configuração), Sortear times, Sortear personagens, Funções secretas (configuração), Partida offline, Partida online, Cópia de segurança, Sala online.

- **Cabeçalho:** nome da ferramenta; à direita, ícones de consulta (ex.: Histórico de dados) ou, na Campainha, o de configurar, que abre as opções num diálogo *(2026-12-23)*.
- **Corpo:** o que vai ser sorteado ou contado e as opções. Ações de gestão (Editar lista, Nova lista, Adicionar dado) ficam aqui, em `secondary`.
- **Rodapé fixo:** a ação da ferramenta em `primary` grande, com o verbo dela (Jogar, Girar, Sortear). Quando um toque sem querer descarta algo em jogo, a ação vira um controle de deslizar (`SwipeToReveal`), como a próxima palavra da Palavras *(2026-12-15)*. Acima, opcional, uma linha de ações médias que mexem no estado (Zerar, Reiniciar), em `warning`. A Campainha não tem rodapé: as áreas dos jogadores ocupam a tela toda e o resultado abre num diálogo *(2026-12-23)*.

### T3. Formulário

Nova sessão, Dado personalizado, Contador, Lista da roleta, Preset, Palavra, Adicionar palavras, Ajustes da partida, Lista de personagens, Pergunta do Quem é mais provável?, Enviar feedback. As telas de segredo do Impostor (Palavra secreta, Rodada de palavras) ficam de fora: nelas, sair esconde o segredo e não pergunta nada.

- **Cabeçalho:** o que se edita (ex.: "Dado personalizado"); sem ícones à direita.
- **Corpo:** campos agrupados em cartões com `FieldLabel`; o erro aparece abaixo do campo. **Excluir** é o último item do corpo, em `danger` com ícone, só ao editar algo que já existe, sempre com confirmação.
- **Rodapé fixo:** um botão só: **Salvar** ao editar, **Criar …** ao criar, **Enviar** no feedback, desabilitado enquanto houver erro. No editor de presets e em Ajustes da partida, **Salvar** também fica desabilitado enquanto nada mudou.
- **Voltar** com mudança não salva (seta do topo, voltar do Android ou do navegador) pergunta "Descartar alterações?", com `useConfirmLeave`. Depois de salvar ou excluir, a tela sai sem perguntar. Não há botão Cancelar: a seta do cabeçalho já cancela.

### T4. Jogo em andamento

Partida, os [jogos](requisitos/jogos/) com tela própria, Relógio de xadrez, Timer por jogador e por time.

- **Cabeçalho:** nome do jogo (na partida, o nome salvo ou “Partida”); à direita, com `GameHeader`, os ícones **Desfazer**, **Encerrar** em `danger` e, na ponta, o de consulta (Evolução do placar, Rodadas), quando existe. Desfazer e Encerrar sempre pedem confirmação. Sem nada para desfazer, o Desfazer fica apagado, no mesmo lugar; o Encerrar some quando o jogo acaba. Nas mesas sem placar, Rodadas é a consulta mesmo sem rodadas fechadas; com placar, a evolução fica no cabeçalho e Rodadas no cartão (RF-21.4). A tela fica ligada (`KeepAwake`, RNF-07).
- **Corpo:** de quem é a vez e o placar no topo, em letra grande. Na partida, a vez é um painel cheio na cor do jogador ou do time (`TurnBanner`), igual na tela de passar o celular; timer e regras do turno ficam num cartão logo abaixo; atalhos em grade de botões médios abaixo.
- **Segredo na tela de cada um** (modo online): fica oculto e só aparece enquanto a pessoa segura, com `HoldToReveal`. Na Ordem Secreta, o cartão de revisão do host fica no corpo rolável, preservando o rodapé fixo (ORD-05.3).
- **Rodapé fixo:** a jogada principal em `primary` grande (Passar a vez; Fechar rodada na Fodinha, no Impostor e na partida sem turno; Próximo). A resposta de uma pergunta do jogo (votação, eliminação, palpite) também fica aqui, não no meio do corpo. Encerrado o jogo, a jogada principal dá lugar à saída ("Voltar ao menu").
- **Voltar** não pergunta quando o jogo fica salvo (Partida e os jogos com tela própria) e pergunta quando algo se perde (relógios).

### T5. Resultado

Resultado dos dados, Times, Resultado do Impostor, Colocação final, Pérolas da partida, resultado do Quem é mais provável?.

- **Cabeçalho:** "Resultado" ou o nome do resultado. No resultado de um jogo que pode ser desfeito, o ícone **Desfazer**, com `UndoHeader` e confirmação, nunca um botão no rodapé. O placar ou a evolução do jogo também é um ícone ali (`consult`).
- **Corpo:** o resultado numa faixa verde (`Notice` com `tone="success"`), em letra grande; detalhes abaixo. A cor é a mesma para qualquer lado que vença: vermelho e azul não indicam vencedor (RNF-11).
  - Na Ordem Secreta, o aviso da vitória coletiva usa a faixa verde. Se o grupo perder, o aviso usa o estilo informativo (ORD-04.1).
- **Compartilhar como imagem** *(2026-12-24)*: botão `secondary` logo abaixo do destaque, com `ShareResultImage`, que usa a mesma moldura para qualquer jogo online. Hoje nas Pérolas da partida e no Quem é mais provável?.
- **Rodapé fixo:** repetir em `primary` (Rolar de novo, Sortear de novo) e uma saída com o destino no nome (ex.: "Voltar ao menu").

### T6. Lista e consulta

Sessões abertas, Sessões arquivadas, históricos, Rodadas, Evolução do placar, Presets, Dicionário, Categoria, Juntar perfis, Banco de perguntas, Novidades.

- **Cabeçalho:** título da lista.
- **Corpo:** cada item é uma **linha** (`ListRow`: nome, detalhe em cinza, seta ›), não um botão colorido. Item que não pode ser escolhido fica apagado, sem a seta, com o motivo no detalhe. Lista vazia mostra um aviso (`Notice`) que diz como criar o primeiro item.
- **Rodapé fixo:** só quando a lista permite criar: **Novo …** em `primary` com o ícone de criar; outras ações (Importar, Compartilhar) em `secondary`. Tela só de consulta não tem rodapé.

Em Novidades na web, o cartão acima do histórico mostra a versão ou build em uso, o botão **Buscar atualizações** e o retorno da consulta (RF-15.8). O aviso transitório de nova versão é um cartão sobreposto no topo, no host (tela inicial, Novidades e listas de sessões) e no convidado (escolha de nome sem edição ou espera sem jogo). Dura 4 segundos, pode ser dispensado e não remove a ação persistente. Não usa diálogo nem bloqueia o restante da tela; respeita a preferência de movimento reduzido.

Na web de desenvolvimento, a faixa amarela mostra **DEV**, o commit curto e o atalho **Novidades**. O primeiro cartão de Novidades reúne o link para o commit no GitHub e as mudanças que ainda não entraram no histórico de versões (RF-15.10).

### T7. Ajustes do app

- **Cabeçalho:** “Ajustes”, com seta para voltar à tela inicial.
- **Corpo:** escolha de **Tema**, controle **Enviar erros do app** com o aviso explicativo e botões `secondary` para abrir **Cópia de segurança** (só na web) e **Enviar feedback**. As preferências são aplicadas ao mudar o controle (RNF-11, RNF-13).
- **Rodapé:** nenhum.

### Aparelho do convidado

Telas do modo online no celular de cada convidado (RF-14.14): Sala do convidado e Entrar na sala. No fim da sala, a ação principal volta para ela (“Entrar de novo”, “Usar aqui”) ou, se a sala acabou, não existe ou a pessoa saiu, é **Digitar o código**, que abre Entrar na sala *(2026-12-24)*.

- **Cabeçalho:** "Sala" e o código; na Campainha online, também o ícone de configurar (RF-19.7); na espera, com partidas do Impostor encerradas, o ícone do placar, que abre numa janela (RF-14.14).
- **Corpo:** no topo, à direita, o nome do jogador em letra pequena (`DonoDoAparelho`), igual em todas as telas *(2026-12-24)*. Abaixo, uma coisa por vez, em letra grande: “Quem é você?” com os nomes livres como botões `secondary` e, abaixo, o campo “Seu nome” com o botão “Entrar” para um nome novo (e a mensagem de erro se o nome se repetir), ou o que esperar. Quando é a vez da pessoa, o aviso ("Sua vez, <nome>!") é o maior texto da tela; o nome do jogo fica pequeno *(2026-12-24)*. Na partida livre, esse aviso é um painel na cor da pessoa ou do time, e o placar tem os mesmos peões do host. Durante um jogo, o topo tem também, à esquerda, o nome dele e **"Como se joga"**, que abre o resumo recolhido (`ComoSeJoga`, RF-14.17). Na espera, o jogo que o host escolheu aparece num cartão, com o nome em letra grande e o resumo (`JogoEscolhido`). O convite para ser o host traz “Aceitar” (`primary`) e “Recusar” (`secondary`). Esperando a rede ou o host, um indicador girando e o aviso.
- **Ordem Secreta:** durante a distribuição, o cartão privado fica acima do botão **Já vi meu número**, ativo depois que o convidado soltar o cartão. Depois ficam a ordem proposta, com os marcadores de cor da sessão, e os números que o host revelar (ORD-05, RF-01.15).
- **Quem é mais provável?:** na escrita, o campo e **Enviar pergunta** no corpo rolável, com as sugestões abaixo. Na votação, pergunta, seleção de jogador e confirmação no corpo rolável. **Escrever pergunta** abre um diálogo independente para perguntas extras, com sugestões editáveis. O resultado final mostra o placar antes da navegação de perguntas (QMP-02, QMP-03, QMP-05).
- **Rodapé:** nenhum, exceto em Entrar na sala (T3, botão **Entrar**) e na própria vez no Quem sou eu? (**Passar a vez**). Fim da sala mostra o motivo e, quando dá para voltar, um botão só, exceto “Você saiu da sala”, que também oferece “Ir para a tela inicial” em `secondary` (RF-14.14).

### Passe o celular

Interrompe qualquer template: o nome do jogador em destaque, deslizar para revelar e nenhum outro botão (`PassPhone`).

**Segredo que só se lê** *(2026-12-23)*: em vez de deslizar para revelar, o cartão "Segure para…" (`SecretCard`) mostra o segredo enquanto o dedo segura, e um `SwipeToReveal` passa para o próximo, desativado até a pessoa ver. Vale para o papel do Impostor, as Funções secretas, a distribuição em Quem sou eu? e Ordem Secreta, além da ferramenta Palavras. Escrever e votar continuam com deslizar para revelar. Na vez da Palavra proibida, a palavra fica à vista para quem descreve, que toca nos botões com o tempo correndo; no modo online, os outros times seguram o cartão (PRO-06.2). Para rever um papel no próprio celular, durante a rodada do Impostor, o botão é menor e não muda de altura ao segurar (`RoleReview`, IMP-10.9).

Quando o **destinatário fica em segredo**, a tela de escrita usa uma instrução sem o nome dele. No Quem sou eu?, a lista "Já escolhidos" também fica oculta durante a escrita (QSE-01.7).

**Segredo ainda não visto** *(decidido em 2026-12-25)*: todo "segure para ver" coberto fica azul (`accent`) até a pessoa ver o segredo atual e cinza (`backgroundSelected`) depois; trocou o segredo, volta ao azul. Vale para `SecretCard`, `QseHoldRow` e `RoleReview`, que é sempre cinza porque só aparece para quem já viu o papel. As cores vêm de `coveredColors` e o estado, de `useSecretSeen`: com `slot`, ele se mantém se o cartão sair da tela e voltar; sem, recomeça a cada pessoa no passa e repassa.

**Tela baixa ou deitada** *(2026-12-24)*: a tela do segredo usa `SecretScreen`, com o `SwipeToReveal` no rodapé fixo, sempre visível. Em tela baixa, o nome e o cartão encolhem; com o celular deitado, ficam lado a lado. O segredo em destaque usa `SecretText`, que encolhe com o cartão. O texto do topo só diz "Passe o celular para" enquanto o celular não chegou; depois, "Só você olha".

**Entrega no Impostor** *(2026-12-24, IMP-02.2)*: no celular compartilhado, a tela de entrega mostra "Sou <nome>" e "Deslize para confirmar". Após soltar o deslize, o cartão entra coberto. O próprio toque usado para confirmar a entrega termina antes de alguém poder segurar o cartão.

## Letra

- O app usa a **Fredoka** em dois pesos: 500 no texto e 600 em título, botão e destaque *(decidido em 2026-12-30)*. Texto de tela passa pelo `ThemedText`; onde ele não serve (campo, desenho em SVG), a família vem de `Fonts.app`. Outro peso não existe na letra e apareceria engrossado.
- Nome de campo ou de grupo usa `FieldLabel`, em minúsculas normais, nunca em caixa-alta.

## Botões

- **Forma de ficha** *(decidido em 2026-12-30)*: cantos totalmente redondos e uma borda mais escura embaixo, que some ao apertar. As cores dessa borda são os tokens com final `Edge`. Botão só com ícone é um círculo sem borda.
- **Botão sempre tem cor**, para não se confundir com texto ou aviso *(decidido em 2026-12-05)*. Variantes de `PrimaryButton`, com o significado de cada cor no RNF-11:

  | Variante | Uso |
  |---|---|
  | `primary` | A ação principal. No máximo uma grande por tela, exceto nos menus (T1) |
  | `secondary` | As outras ações |
  | `danger` | Encerra, apaga, descarta ou tira alguém do jogo ("Errou" no palpite do Impostor) |
  | `dangerSolid` | Só o botão que confirma um diálogo com `tone="danger"` |
  | `warning` | Zera ou reinicia algo que dá para refazer, encerra sem registrar resultado ou passa a vez sem ponto ("Não acertou") |

- **Todo botão grande ou médio tem ícone** desenhado à esquerda do texto, do conjunto Material Community Icons (`@expo/vector-icons`), na cor do texto do botão; nada de emoji, e o texto continua sempre visível *(decidido em 2026-12-06; vale para todas as telas desde 2026-12-08)*. Exceções: o **Desfazer** e o **Encerrar** dos jogos, só com ícone no [cabeçalho](#cabeçalho), os botões dos diálogos e as escolhas de opção única, inclusive as frases da votação de Adivinhe a frase, em que cada botão é uma opção.
- **A mesma ação usa sempre o mesmo ícone:** `ACTION_ICONS` em `src/constants/icons.ts` (Salvar, Criar, Juntar, Excluir, Zerar, Desfazer, Encerrar, Repetir, Compartilhar, Enviar, QR code, Voltar ao menu, Cancelar). Os utilitários têm o ícone deles em `UTILITY_ICONS`, no mesmo arquivo. Ação nova que se repete entra na tabela.
- Botões lado a lado: no máximo 3, tamanho `medium`, ícone em cima (`iconPosition="top"`) quando o texto não cabe.
- **Escolha de opção única não parece botão:** as opções ficam presas num trilho em tom apagado ou, quando são muitas (`wrap`), cada uma com o próprio fundo apagado, sem uma caixa em volta de todas; a marcada fica em azul, com o nome do grupo em cima e, quando ajuda, uma frase que explica a opção marcada (`SegmentedControl`) *(decidido em 2026-12-06)*.
- **Jogo que pede mais jogadores aparece desabilitado**, com quantos faltam escrito embaixo e no nome acessível (RF-10.13): `GameButton` no Sortear times e carta apagada, sem relevo, no `GamePicker` *(decidido em 2026-12-24)*.
- **Configuração de um jogo** usa `SetupScreen`, com a ação no rodapé por `SetupFooter`, para o mesmo formulário servir na Partida offline, na online e no "Jogar de novo" (RF-10.14).
- **Ordem Secreta:** na configuração, abaixo do tema, a caixa “Permitir trocar dois nomes” começa desmarcada; na revelação, a ação de troca só aparece quando permitida (ORD-01.2, ORD-03.2). Na partida online, a caixa “Ordem inicial aleatória” aparece abaixo da opção de troca (ORD-05.1).
- **Configuração longa abre resumida** *(decidido em 2026-12-24, nas regras da partida)*: um cartão com as regras em uma linha e o botão "Personalizar mesa", que abre os ajustes logo abaixo (`RulesCard`, RF-10.16). O que tem erro não fica escondido no recolhido. O editor de componentes segue RF-21.1, sem cartão na Partida livre.
- **Começar apagado diz por quê** *(decidido em 2026-12-24, no Impostor)*: o motivo fica em vermelho logo acima do botão, no `SetupFooter`, e não no meio do corpo.
- **Também tem versão online** *(decidido em 2026-12-24)*: ícone `ACTION_ICONS.salaOnline` no canto direito do botão ou da carta (`online` no `PrimaryButton` e no `MenuCard`) ou da carta do jogo (`GamePicker`), sempre com uma legenda na tela (`OnlineLegend`), que o leitor de tela lê junto com o item. Na Partida online, em que tudo é online, o ícone não aparece.
- **Escolher o jogo** usa `GamePicker`: cartas pequenas com ícone, três por linha no celular, e a escolhida em azul. A explicação do jogo vem logo abaixo, em texto sem cartão. O ícone de cada jogo fica em `src/constants/game-icons.ts` (RF-10.14).
- **Botão com uma linha de explicação** (`detail` do `PrimaryButton` e do `MenuCard`) só quando o nome não basta para escolher, como em Partida offline e Partida online *(2026-12-24)*.

## Cabeçalho

- Atalho para uma tela de consulta (histórico de jogadas dos Dados e da Roleta, rodadas da Fodinha, evolução do placar) fica só como **ícone no canto superior direito**, com `HeaderIconButton` e nome acessível *(decidido em 2026-12-08)*. No máximo 2 ícones, ou 3 nos jogos (T4).
- **Encerrar um jogo** também fica só como ícone no cabeçalho, em vermelho, para não se confundir com os de consulta *(decidido em 2026-12-23)*. Vale para os jogos (T4); "Encerrar sessão" continua como botão no menu, e o "Encerrar" que confirma um diálogo continua como botão com texto. O ícone aparece em todas as telas do jogo em andamento, inclusive numa pergunta como "Mais uma rodada?" do Impostor *(decidido em 2026-12-24)*; só fica de fora a tela cheia de passar o celular.
- **Desfazer uma jogada** também fica só como ícone no cabeçalho dos jogos, à esquerda do Encerrar. O nome acessível e o título da confirmação (`UndoDialog`) dizem o que será desfeito, como "Desfazer pontos?" *(decidido em 2026-12-23)*. Vale também na tela de resultado de um jogo (T5), sem o Encerrar *(decidido em 2026-12-24)*.
- **Som e vibração da Campainha online** abrem num diálogo pelo ícone de configurar no cabeçalho (`ACTION_ICONS.configurar`), no host e no convidado.
- O título diz onde a pessoa está.

## Avisos e resultados

- Aviso é texto cinza em itálico, sem fundo; resultado aparece numa faixa verde de cantos redondos, sem borda (`Notice`) *(decidido em 2026-12-05)*.
- Aviso que pede uma ação (ex.: "Nova versão disponível." na versão web) traz o botão logo abaixo do texto, com o ícone da ação (`ACTION_ICONS`).

## Diálogos

- `ConfirmDialog`, nunca o `Alert` (não mostra botões na web).
- Diálogos com campos usam `ConfirmDialog` com o formulário em `children`. O conteúdo rola acima do teclado e `confirmDisabled` bloqueia a confirmação enquanto houver valores inválidos.
- Diálogo de resultado (Campainha) diz o resultado no título e só fecha pelos botões (`backdropCancels={false}`). Quando ele abre no meio de toques rápidos, `locked` ignora os toques por um instante. Diálogo de opções tem o nome da configuração no título e um botão só, "Pronto".
- Nas confirmações, o título é uma pergunta com o verbo ("Excluir dado?"); a mensagem diz o que se perde; o botão de confirmar repete o verbo ("Excluir").
- Encerrar, apagar ou descartar usa `tone="danger"`; zerar ou reiniciar usa `tone="warning"`; confirmar sem perda (ex.: Sortear novos times) usa o padrão.
- Num diálogo de encerrar, a segunda ação (`secondaryAction`), que encerra sem registrar resultado, usa `variant: 'warning'`: fica âmbar, entre o "Encerrar" vermelho e o "Cancelar" azul claro (ex.: "Encerrar sem vencedor" na partida e na Fodinha) *(decidido em 2026-12-15)*.
- Na pergunta "Time 2 acertou?" ao passar a vez (RF-05.12), "Não acertou" usa `warning`, para não se confundir com o "Cancelar" azul claro *(decidido em 2026-12-24)*.

## Voltar

- A seta do cabeçalho é o único voltar genérico. Botão de saída no rodapé só existe quando leva a outro lugar e diz qual (ex.: "Voltar ao menu").
- Nas telas do convidado online, a seta se chama “Sair da sala” e pede confirmação, avisando como entrar de novo. Só após sair há a opção “Ir para a tela inicial”, sem deixar a sala na pilha (RF-14.4, RF-14.14).
- O menu da sessão é a exceção: não tem seta, e quem quer ir à tela inicial usa "Sair da sessão" na aba Sessão (RF-01.14).
- Pergunta antes de sair quando algo se perde: formulário com mudança, relógio rodando, voltar do Android no menu da sessão (RF-01.14).

## Textos

- Verbos fixos: **Novo/Nova …** abre a criação de algo (Nova sessão, Novo preset), **Começar** dá a partida (sessão, partida, relógio), **Encerrar** termina (sessão, partida, jogo), **Fechar** só para rodada e para a sala online, **Salvar** ao editar e **Criar** para confirmar algo novo.
- Textos em PT-BR (RNF-03).

## Cores

- O código usa só os tokens de `src/constants/theme.ts` (`accent`, `danger`, `warning`, `success`, …) e `PlayerColors` para as cores de jogador. Cor fixa no meio de uma tela não entra.
- No placar, um peão (`PlayerPawn`) com a inicial do jogador ou o número do time fica ao lado do nome; no diálogo de fechamento da rodada, uma ficha na mesma cor (RF-05.14). As cores seguem a ordem das do gráfico da evolução, e o peão usa o tom que dá contraste à letra branca. O nome mantém a cor de texto do tema, e os valores mostram quanto cada pessoa ou time ganhou ou perdeu.
- Na apuração da Fodinha e das mesas com componentes, os cartões de resultado compartilham o mesmo visual, com a ficha de cor, valores e perda em `danger`; os campos e ações rolam no diálogo (RF-21.3, RF-21.4).
- As outras linhas e cards usam uma ficha redonda ao lado do nome (`PlayerColorMark`), sem traço vertical na borda. Chips, opções, resultados e nomes dentro de frases usam uma ficha menor (`dot`). Na roleta de jogadores, a fatia usa o tom da cor que dá contraste ao texto branco. As cores dos botões, dos avisos e das pontuações mantêm seu significado (RF-01.15).

## Cantos e cartões

- O fundo da tela é azul bem claro (no escuro, azul-noite) e as peças ficam por cima em `backgroundElement`, sem sombra. Uma peça dentro de um cartão usa `backgroundSelected`.
- Cada tipo de peça tem um canto com nome em `Radius` (`src/constants/theme.ts`): botão, cartão, painel, campo, botão de ícone, faixa e etiqueta. Número solto só em desenho com medida própria, como a bolinha do jogador e a caixa de marcar.
- Conteúdo agrupado fica num `Card`, que já traz fundo, canto e margem.
- **Direção do visual** *(decidida em 2026-12-30)*: "Peças", com botões e cartões em forma de ficha e menus em cartas de baralho, sem imagem de fundo, desfoque, sombra borrada nem biblioteca nova.
