# Modo online

> Requisitos: RF-14 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Modo opcional em que cada jogador usa o próprio aparelho para ver os segredos e fazer as suas jogadas. O celular de quem conduz a sessão (o **host**) continua rodando o jogo. Os outros entram pelo navegador, e uma sala na nuvem repassa as mensagens sem guardar o jogo (RF-14.7).

## RF-14 — Modo online
- RF-14.1 O modo online é **opcional** e precisa de internet em todos os aparelhos. O passa e repassa continua sendo o padrão e funciona offline (RNF-01).
- RF-14.2 **Abrir a sala:** a aba Sessão do menu tem **"Sala online"**, que abre a tela da sala (template T2 do [guia de interface](../../interface.md), ação principal "Abrir sala"; com a sala aberta, o botão do menu mostra o código). Com a sala aberta, a ação principal é **"Escolher o jogo"**, que leva à Partida online (RF-14.16); sem nenhum convidado conectado, ela fica apagada, com “Espere alguém entrar.” acima. O host escolhe obrigatoriamente seu jogador em "Quem é você?". Se a abertura falhar, a escolha fica marcada para tentar de novo. Ao abrir a sala, o app mostra um **código de 5 caracteres** (sem letras e números que se confundem, como 0 e O, 1 e I) e um **QR code** com o link de entrada. Embaixo do QR code fica o link: tocar nele copia o link para a área de transferência, pronto para colar numa mensagem, e mostra "Link copiado". O host pode ser o app instalado ou a [versão web](versao-web.md).
- RF-14.3 **Entrar pelo navegador:** os convidados abrem o link (QR code, ou o endereço e o código), sem instalar o app e sem criar conta. A página é a [versão web](versao-web.md) do próprio app (RF-15), numa rota de convidado que não abre o banco de dados do navegador, a não ser quando o convidado aceita ser o host (RF-14.15).
- RF-14.4 **Escolher ou digitar o nome:** ao entrar, o convidado vê **“Quem é você?”** com os jogadores da sessão que ainda não têm aparelho, como botões. O nome do host fica reservado e nunca aparece para os convidados.
  - **Escolher um nome da lista** liga o aparelho a esse jogador, que continua nas partidas em andamento.
  - **Digitar um nome novo** em “Seu nome” e tocar em **“Entrar”** cadastra o jogador na sessão, sem aprovação do host. Ele só joga a partir da próxima partida. Valem os limites e a comparação de RF-01.10, inclusive com o nome do host: um nome igual a um da sessão é recusado com “Já tem um jogador com esse nome.”
  - O host pode desligar o aparelho de um jogador. O jogador continua na sessão, sem aparelho, e o nome volta para a lista. O host pode removê-lo em Jogadores.
  - **Editar nome:** na tela de espera, inclusive entre as partidas do Impostor, o convidado corrige o próprio nome. A janela abre com o nome atual e o aviso “Escolheu o nome errado? Saia da sala e entre de novo.”, para ninguém renomear outro jogador. Valem as mesmas regras do nome novo. O jogador continua o mesmo, com a cor, os pontos, o histórico e o aparelho. Durante um jogo o botão não aparece, porque alguns jogos guardam os nomes do começo.
  - **Sair da sala** no cabeçalho abre a pergunta “Sair da sala?” com “Sair” e “Cancelar”. Quando a sala na nuvem confirma a saída, o aparelho mostra “Você saiu da sala”. Se o host estiver desconectado, a sala entrega a saída quando ele voltar, mesmo que a página do convidado já esteja fechada. O jogador continua na sessão, o nome volta para a lista e quem estava numa partida segue pelo aparelho do host (RF-14.5), menos em Adivinhe a frase, que espera o jogador voltar (FRA-01.3). Para voltar à sala, o convidado toca em **"Digitar o código"**, abre o link ou lê o QR code de novo.
- RF-14.5 **Modo misto:** o jogador sem aparelho conectado continua usando o celular do host no passa e repassa. A exceção é Adivinhe a frase, que exige todos conectados (FRA-01.2).
  - Com **todos** os jogadores da partida conectados (o host conta como conectado), a Partida livre e os presets de placar mudam a vez direto, sem "Passe o celular" (RF-03.6). Se alguém cair ou não tiver aparelho, a tela volta na próxima troca de vez.
- RF-14.6 **Lobby:** o host vê quem está conectado e quem caiu, ao lado do nome de cada jogador, e quantos aparelhos ainda estão escolhendo o nome. Sem internet, a tela avisa que está tentando de novo. A sala fica ligada a uma sessão; encerrar a sessão fecha a sala.
- RF-14.7 **O host manda no jogo:** o estado e as regras ficam no celular do host, com a mesma lógica do modo standalone. A sala na nuvem repassa mensagens e guarda temporariamente os avisos de saída pendentes, sem guardar o jogo. Ao passar o host, o estado muda de celular (RF-14.15).
- RF-14.8 **Cada um recebe só o que é seu:** um segredo (palavra, papel, voto) só é enviado ao aparelho do próprio jogador.
- RF-14.9 **Queda de conexão:** o convidado que recarrega a página ou perde a rede volta como o mesmo jogador, na tela em que estava. Cada aparelho de convidado guarda uma chave própria no navegador, que o identifica ao voltar. Quando o host recarrega o app com a sala ativa, recupera a mesma sala, sua identidade e os vínculos dos convidados pelo registro local. O servidor determina se a sala expirou (RF-14.10). Se o host cair, o jogo fica salvo no celular dele (RF-01.6) e continua quando ele voltar. Quem volta para o app ou para a página depois de um tempo em segundo plano, host ou convidado, reconecta na hora: se a conexão parece aberta mas a sala não responde em 3 segundos, o app a troca. Sem conexão, o app tenta de novo com esperas cada vez maiores, de 1 a 15 segundos, que só voltam ao começo depois de uma conexão durar 25 segundos.
  - **Host ausente:** a tela do jogo continua aberta no convidado, com o que ele estava fazendo e o aviso "Aguardando o host voltar." Fora de um jogo, na Campainha online, em Dados e moeda, na Roleta, nos sorteios e nas telas só de leitura do placar, ele vê "Aguardando o host".
  - **Jogada guardada:** no Impostor, Quem sou eu?, Adivinhe a frase, Meu top 5, Funções secretas, Stop, Palavra proibida (PRO-06.5), Mímica (MIM-05.1) e Palavras, a jogada feita sem o host ou sem rede fica guardada no aparelho do convidado, uma por vez, e vai sozinha quando a conexão voltar, mesmo que ele recarregue a página. Ela não passa pela nuvem antes disso (RF-14.11). Se o host não responde em 3 segundos, o aviso diz que ele ainda não recebeu a jogada. Se o jogo já seguiu para outra partida, vez ou rodada, a jogada guardada é descartada.
- RF-14.10 **Fechar a sala:** o host fecha a sala a qualquer momento, por **"Fechar sala"**, o último item da tela da sala, com confirmação, e os convidados veem "Sala encerrada". Encerrar a sessão fecha sua sala e cancela uma abertura em andamento. Uma sala sem o host conectado por 30 minutos fecha sozinha.
- RF-14.11 **Privacidade:** nada do jogo fica na nuvem depois que a sala fecha. Sem conta e sem coleta de dados de quem joga (RNF-05).
- RF-14.12 **Jogos com suporte:** cada jogo diz o que acontece no aparelho de cada um. A Partida livre compartilha vez, cronômetro e placar. Têm suporte interativo o Impostor ([IMP-10](../jogos/impostor.md#imp-10--modo-online)), [Quem sou eu?](../jogos/quem-sou-eu.md#qse-07--modo-online), [Funções secretas](funcoes-secretas.md) (RF-07.8), [Stop](../jogos/stop.md#stp-05--modo-online), [Palavra proibida](../jogos/palavra-proibida.md#pro-06--modo-online), [Adivinhe a frase](../jogos/adivinhe-a-frase.md), [Meu top 5](../jogos/meu-top-5.md) e [Mímica](../jogos/mimica.md). Os três últimos só existem no modo online. A [Campainha online](campainha.md#rf-19--campainha-online) e a ferramenta [Palavras](palavras.md) (RF-08.12) também usam os aparelhos. Dados e moeda (RF-06.15), Roleta (RF-06.16), o resultado de Sortear times (RF-02.11) e Sortear personagens (RF-16.8) aparecem nos convidados enquanto o host está na tela deles, e a tela do host avisa isso; com um jogo na sala, ficam só no celular do host. A sala tem um jogo online por vez (FRA-01.4, RF-19.5). Os jogos e utilitários sem suporte ao modo online seguem só no celular do host.
- RF-14.13 **Só o host é o host:** ao abrir a sala, o app do host recebe uma chave secreta. Sem ela, ninguém se conecta como host, nem sabendo o código. A sala só aceita mensagens pequenas no formato esperado, e o host confere toda ação de convidado com as regras do jogo. Quem conecta e não se apresenta não ocupa lugar: o host e os convidados sempre conseguem entrar. Um convidado que manda mensagens sem parar (mais de 40 seguidas, ou 10 por segundo) é desconectado, e os convidados criam no máximo 5 nomes novos por aparelho e 50 por sala; depois disso, escolhem da lista ou o host cadastra.
- RF-14.14 **Telas do convidado:** o aparelho do convidado mostra a escolha do nome, a tela de espera e as telas de cada jogo. Em todas elas, depois da escolha, o nome do jogador fica pequeno no canto superior direito do conteúdo, só para indicar de quem é o aparelho. Na vez da pessoa, o aviso a chama pelo nome, em todos os jogos: **"Sua vez, <nome>!"**. Entre as ações, a espera mostra o indicador “Aguardando o host” e uma linha com o que está acontecendo:
    - sem jogo, “O host vai começar o próximo jogo.”;
    - com uma partida em andamento sem a pessoa, “Tem uma partida em andamento. Você entra na próxima.”;
    - com a pessoa na partida e o host em outra tela, “Tem uma partida em andamento. Ela volta quando o host abrir.”;
    - na distribuição do Impostor, quantos já viram o papel (IMP-10.5).

    As partidas da Partida offline (RF-14.16) não contam.
  - Na **Partida livre**, os convidados acompanham a vez, o cronômetro e os pontos da partida que o host abriu. Os controles ficam no host.
    - O aparelho de quem joga mostra **"Sua vez, <nome>!"** em destaque; os outros, "Vez de Fulano". Na vez por time, todos do time veem **"Vez do seu time!"**. No rodízio interno, só o jogador da vez vê o aviso (RF-03.5).
    - Abaixo da vez, "Próximo: Fulano", "Você é o próximo" ou "Seu time é o próximo". Com a ordem em "Ocultar" (RF-03.9), nada aparece.
    - No placar, os nomes ficam em letra grande e a linha do convidado, ou a do time dele quando os pontos são por time, vem marcada com "Você" ou "Seu time". O nome da partida fica pequeno, no topo.
  - No [Impostor](../jogos/impostor.md#imp-10--modo-online), o convidado vê os segredos, participa da votação, digita o palpite quando é o impostor e acompanha a rodada, o timer, a eliminação e o resultado. Depois da primeira partida encerrada, a espera ganha no cabeçalho o ícone **"Ver placar do Impostor"**, que abre uma janela com os pontos acumulados. Ela continua disponível com o host fora e fecha sozinha quando um jogo começa.
  - Em [Adivinhe a frase](../jogos/adivinhe-a-frase.md), o convidado escreve, vota e vê a revelação no próprio aparelho. Na adivinhação, todos veem o cronômetro. Quem dá as dicas vê a frase e pode tocar **Acertou**; quem adivinha pode tocar **Desistir** (FRA-03.1, FRA-03.2). Ao encerrar, todos veem as Pérolas da partida (FRA-05).
  - No [Meu top 5](../jogos/meu-top-5.md), o convidado escreve os itens, ordena, adivinha e vê a revelação e a colocação final (TOP-02, TOP-03, TOP-05.1).
  - Em [Quem sou eu?](../jogos/quem-sou-eu.md#qse-07--modo-online), o convidado vê os personagens dos outros enquanto segura a linha de cada um (QSE-07.12), nunca o próprio, escreve o do seguinte quando os personagens são dos jogadores e pode passar a própria vez (QSE-07.11).
  - Na [Palavra proibida](../jogos/palavra-proibida.md#pro-06--modo-online), quem descreve joga no próprio aparelho, os outros times seguram para ver a palavra e conferir, e os colegas veem só o tempo e o placar. O convidado também escreve as palavras do grupo.
  - Na [Mímica](../jogos/mimica.md), quem está na vez e os outros times seguram para ver a palavra, e os colegas veem só o tempo e o placar (MIM-02).
  - No [Stop](../jogos/stop.md#stp-05--modo-online), o convidado escreve as respostas, toca em "Stop!" e acompanha a conferência, o placar e a colocação final.
  - Em [Funções secretas](funcoes-secretas.md), o convidado segura para ver a própria função quantas vezes quiser e, quando o host mostra todas, vê a de cada um (RF-07.8).
  - Em [Palavras](palavras.md), o convidado da vez segura para ver a palavra e desliza para sortear a próxima. Ele também escreve as palavras do grupo (RF-08.12).
  - Em [Dados e moeda](dados-e-sorteios.md), o convidado vê cada jogada e rola os mesmos dados no próprio aparelho (RF-06.15). Na Roleta, vê o disco girar (RF-06.16). Nos sorteios de [times](times.md) e de [personagens](personagens.md), vê o próprio resultado em destaque e o de todos (RF-02.11, RF-16.8).
  - Na [Campainha online](campainha.md#rf-19--campainha-online), o convidado aperta o botão grande e vê a ordem de quem apertou (RF-19.2).
  - “Sala encerrada”, “Sala não encontrada” e “Você saiu da sala” têm o botão **"Digitar o código"**, que abre a tela de entrar na sala.
- RF-14.15 **Passar o host:** com a sala aberta, o host toca em **"Passar o host"** e escolhe um convidado conectado e já com nome. O celular do convidado pergunta “Quer ser o host?”, com **"Aceitar"** e **"Recusar"**. Ao aceitar, o navegador dele abre o menu da sessão e vira o host da mesma sala, com o mesmo código, e os outros convidados continuam ligados aos seus jogadores.
  - **Só entre partidas:** com qualquer jogo em andamento na sessão, o botão fica desabilitado e a tela diz por quê.
  - **O que vai:** a sessão, os jogadores e as cores, o histórico e o placar, o último sorteio de times, os contadores, os dados personalizados, as listas da roleta, a última configuração das [Funções secretas](funcoes-secretas.md) e as palavras escritas pelo grupo no Impostor e na ferramenta Palavras (RF-08.8). Presets, dicionário, listas de personagens e de funções e perfis são de cada aparelho e não vão: os jogadores são ligados pelo nome aos perfis do novo host (RF-18.2). Relógio do Timer em andamento não vai.
  - **Nada se perde:** o novo host confere cada campo como na cópia de segurança (RF-15.9.3) e grava a sessão ao lado das que já tem. O host anterior só deixa de ser host quando o outro assume a sala; se o convidado recusar, cair ou não conseguir gravar, tudo continua como estava, com um aviso.
  - **Host anterior:** vira convidado, ligado ao próprio jogador sem escolher o nome. Na versão web, na mesma aba; no app instalado, o botão **"Entrar como convidado"** abre o navegador. A sessão continua aberta no aparelho dele como uma cópia, que não recebe as próximas partidas.
  - **Chave:** o novo host recebe uma chave provisória, que só serve para assumir a sala e deixa de valer se a passagem falhar. Ele troca a chave secreta da sala ao assumir, e o aparelho anterior não consegue mais voltar como host (RF-14.13).
  - **Quem não pode receber:** o navegador que não salva os dados (RF-15.13) ou com o app aberto em outra aba (RF-15.12) mostra o motivo e não recebe a sessão.
- RF-14.16 **Partida offline e Partida online:** cada uma só começa partidas do próprio modo (RF-10.14).
  - **Offline com a sala aberta:** o Impostor, o Quem sou eu?, o Stop, a Palavra proibida e as Funções secretas ficam só no celular do host: ninguém recebe nada no próprio aparelho, e a sala fica livre para um jogo online (FRA-01.4) ou para a Campainha online. A Partida livre e os presets de placar continuam compartilhando a vez, o cronômetro e o placar (RF-14.12).
  - **Online** só começa com a sala aberta, conectada e com pelo menos um convidado conectado; sem isso, o jogo não cai no passa e repassa, e a tela leva à sala. Quem não tem aparelho joga pelo celular do host (RF-14.5). Se a sala fechar no meio, a partida que já começou pode terminar no celular do host.
  - "Jogar de novo" e "Distribuir de novo" mantêm o modo, com a mesma exigência na online.
- RF-14.17 **Jogo escolhido e "Como se joga":** com a Partida online aberta no host (RF-10.14), quem está na espera vê **"Próximo jogo"**, o nome do jogo marcado e um resumo de como se joga. O jogo que já vem marcado ao abrir a tela conta (RF-10.15).
  - **Muda junto:** se o host marca outro jogo, a espera troca. Se ele sai da Partida online sem começar, ela volta ao texto do RF-14.14. Quem entra ou recarrega depois da escolha também vê o jogo. Abrir a Sala online por cima da Partida online não desfaz a escolha.
  - **Partida em andamento vale mais:** com um jogo na tela ou o aviso de partida em andamento (RF-14.14), a escolha não aparece. Se a tela do host só oferece continuar uma partida, também não.
  - **Só o jogo:** as configurações, como a categoria e o número de impostores, não vão para os aparelhos (RF-14.8). Um preset do Impostor, inclusive o Local secreto, aparece como "Impostor", porque o nome do preset pode dar pistas.
  - **Com o jogo começado**, o nome dele fica no topo, à esquerda, e o resumo fica recolhido em **"Como se joga"**, que abre e fecha com um toque. Partida livre, presets de placar, Campainha online, Palavras e as outras ferramentas não têm resumo.
  - O texto é o mesmo que o host lê ao escolher o jogo na Partida online.

## Regras confirmadas

- 2026-12-24 (Yuiti, #320). O convidado vê o jogo que o host marcou na Partida online antes de ele começar, inclusive o que já vem marcado ao abrir a tela, com um resumo que fica recolhido durante o jogo (RF-14.17).
- 2026-12-24 (Yuiti). Nas salas online, o aviso da vez chama a pessoa pelo nome: "Sua vez, <nome>!", em todos os jogos (RF-14.14).
- 2026-12-24 (Yuiti). O nome do convidado é só um indicador pequeno, no canto superior direito da página, e não no cabeçalho (RF-14.14).
- 2026-12-24 (Yuiti, #355). A espera do convidado diz o que está acontecendo no jogo (RF-14.14).
- 2026-12-24 (Yuiti). Os pontos do Impostor saem do corpo da espera do convidado e abrem numa janela, pelo ícone no topo (RF-14.14).
- 2026-12-24 (Yuiti). Na Partida livre, o convidado da vez vê o aviso de que é a vez dele; na vez por time, o aviso vale para o time todo, e no rodízio interno, só para o jogador da vez. "Próximo" não aparece quando o host oculta a ordem (RF-14.14).
- 2026-12-24 (Yuiti). Quem escolhe Partida offline joga só no celular do host, mesmo com a sala aberta (RF-14.16).
- 2026-12-24 (Yuiti, #356). As telas de fim da sala levam a digitar o código (RF-14.14), o host com a sala aberta tem “Escolher o jogo”, apagado até alguém entrar (RF-14.2), e “Editar nome” avisa quem escolheu o nome errado (RF-14.4).
- 2026-12-24 (Yuiti). Com todos conectados, a partida não pede para passar o celular. Os jogos sem versão online continuam no passa e repassa até terem uma (RF-14.5). O convidado pode editar o próprio nome na tela de espera, para corrigir um erro de digitação (RF-14.4).
- 2026-12-24 (Yuiti). Com o host fora, a jogada do convidado fica guardada no próprio aparelho, e não na sala, e chega quando o host voltar (RF-14.9).

- 2026-12-23 (Yuiti). Os convidados acompanham a Partida livre aberta pelo host, incluindo o cronômetro e o placar, e veem os pontos públicos do Impostor (RF-14.14).

- 2026-12-15 (Yuiti). Em Adivinhe a frase, o convidado também escreve, vota e vê a frase, o cronômetro e o botão **Acertou** ou **Desistir**, conforme o papel na vez (FRA-03.2, RF-14.14).
- 2026-12-15 (Yuiti). O convidado escolhe um nome livre da sessão (o aparelho fica ligado a esse jogador, que segue nas partidas em andamento) ou digita um nome novo, que vira um jogador cadastrado sem aprovação do host e joga a partir da próxima partida. Nome digitado igual a um da sessão é recusado (RF-14.4). O host cadastra quem joga sem aparelho. A reconexão mantém a identidade (RF-14.9).

- 2026-12-13 (Yuiti). A identidade do host fica reservada até a sala fechar, inclusive entre partidas. Nenhum convidado pode escolher esse jogador. Ao recarregar, o app recupera a mesma sala e a identificação do host e dos convidados (RF-14.9). O host precisa fechar a sala para remover seu jogador.
- 2026-12-14 (Yuiti). No Impostor, o convidado acompanha a rodada, o timer, a eliminação e o resultado no próprio aparelho (RF-14.14, IMP-10.6, IMP-10.7).
- 2026-12-14 (Yuiti). Tocar no link de convite embaixo do QR code copia o link, com o aviso "Link copiado", no app e na versão web (RF-14.2).
- 2026-12-14 (Yuiti). A seta no cabeçalho do convidado pede confirmação para sair da sala. O jogador continua na sessão e a espera mostra “Aguardando o host” (RF-14.4, RF-14.14).

Decisões de Yuiti (2026-12-05):
- O modo online é uma opção que exige internet; o passa e repassa offline continua sendo o padrão.
- Os jogadores costumam estar no mesmo lugar, mas o modo não deve impedir jogar à distância (ex.: por chamada de vídeo).
- Os convidados entram **pelo navegador**, sem instalar o app.
- A sala fica na nuvem, e não num servidor dentro do celular do host: uma página servida pela rede local esbarraria em restrições do sistema operacional e não funcionaria à distância.

2026-12-10 (Yuiti, plano da Fase 8):
- A sala é um **Durable Object da Cloudflare** (um por código), no mesmo Worker e no mesmo endereço da versão web, no plano grátis. Se o limite diário grátis acabar, a sala fica indisponível até o dia seguinte, sem cobrança, e o passa e repassa segue normal.
- O endereço continua o da versão web (`*.workers.dev`), sem domínio próprio.
- O host também pode ser a versão web (RF-14.2).
- Sem criptografia de ponta a ponta por enquanto: a sala é do próprio app e não grava os dados do jogo (RF-14.11).
- Nenhuma permissão nova no celular nem no navegador.

## Itens em aberto

- Passar o host (RF-14.15, issue #134): confirmar com o Yuiti que é só entre partidas, que o host anterior fica com uma cópia aberta da sessão e que passar de volta cria outra sessão com o mesmo nome no aparelho dele.
