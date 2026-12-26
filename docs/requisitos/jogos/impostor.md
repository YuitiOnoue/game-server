# Impostor

> Prefixo: IMP · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-01 (jogadores da sessão), RF-03.6 (tela "Passe o celular para…"), RF-05 (placar da sessão), RF-11 (desfazer), RF-01.8 (resumo da sessão)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo do jogo

Primeiro **jogo pronto** do app. Todos os jogadores recebem a mesma **palavra secreta**, exceto o(s) **impostor(es)**. A cada rodada os jogadores dão dicas em voz alta, discutem e votam em quem acham que é o impostor. Os inocentes vencem quando **todos** os impostores são eliminados. Os impostores vencem quando ficam em número igual ou maior que os inocentes, ou quando um impostor eliminado acerta a palavra.

- Roda no modo **standalone (passa e repassa)** e **100% offline** (RNF-01). No modo online (RF-14), os segredos e a votação vão para o aparelho de cada jogador (IMP-10).
- Usa os jogadores da **sessão ativa**.
- **Palavras:** informadas pelo mestre ou pelos jogadores, ou sorteadas do dicionário de palavras (RF-08, IMP-01.11).
- A lógica do jogo (sorteio, votação, condições de vitória) fica em TypeScript puro, como manda a diretriz de arquitetura ([geral.md §6](../geral.md)).

## Requisitos

### IMP-01 — Configuração da partida
Todas as opções são definidas **antes** da partida, em uma tela de configuração.

- IMP-01.1 **De onde vêm as palavras** (RF-08.11):
  - **Mestre:** um jogador da sessão é escolhido como mestre. Ele **não participa** da partida, informa a palavra e a dica e conduz o jogo.
  - **Escritas pelo grupo:** cada jogador escreve uma palavra e uma dica (IMP-03).
  - **Dicionário** (padrão, também num preset novo): o app sorteia palavra e dica do dicionário (IMP-01.11). Não há mestre: todos jogam.
- IMP-01.2 **Número de impostores** (padrão: 1). Nas várias rodadas e na dinâmica (IMP-01.10), o app só aceita valores em que, no início, os impostores sejam **menos** que os inocentes. Na rodada única (IMP-01.10), o máximo é 1, ou **2 com 7 ou mais participantes**.
- IMP-01.3 **Impostor recebe a dica** (sim/não, padrão: sim).
- IMP-01.4 **Impostor pode tentar adivinhar a palavra** (sim/não, padrão: sim).
- IMP-01.5 **Tipo de votação:** aberta ou fechada (IMP-05).
- IMP-01.6 **Timer da rodada de dicas:** ligado/desligado e duração.
- IMP-01.7 **Pontuação:** pontos por vitória dos inocentes (padrão: **1**) e do impostor (padrão: **2**).
- IMP-01.8 **Mínimo de 3 jogadores participando** (o mestre não conta). Com menos de 3 na sessão, o jogo fica desabilitado (RF-10.13).
  - O Impostor é configurado e começa na própria **"Nova partida"**: fica no seletor "Jogo" depois de Partida livre e dos presets (entre eles os presets do Impostor, como o Local secreto, RF-10.9 e LOC-09), e, escolhido, troca a configuração da partida de placar por uma explicação curta, a configuração do Impostor (IMP-01.1 a IMP-01.12) e o botão **"Começar Impostor"**. Não tem botão próprio no menu da sessão. O placar do Impostor fica no Histórico de partidas (IMP-07.2).
  - Com o botão de começar apagado, o motivo (ex.: "Escolha quem vai ser o mestre.") fica logo acima dele, no rodapé fixo.
  - A partida do Impostor fica por cima do menu da sessão: voltar dela leva ao menu. Com uma partida em andamento, a aba Jogar mostra **"Continuar Impostor"**.
- IMP-01.9 A última configuração usada fica salva na sessão e vem preenchida na próxima partida. Uma partida começada por um preset do Impostor (RF-10.9) não troca essa configuração.
- IMP-01.10 **Duração do jogo** (o seletor mostra "Dinâmica" primeiro):
  - **Rodada única:** uma rodada de dicas e uma votação decidem o jogo (IMP-06.6). Com 2 impostores, pegar um deles basta para os inocentes vencerem, a menos que ele acerte a palavra.
  - **Várias rodadas:** eliminações rodada após rodada até um lado vencer (IMP-06.1 e IMP-06.2).
  - **Dinâmica** (padrão, também nos presets do Impostor, RF-10.9, e no Local secreto, LOC-09): como "Várias rodadas", mas o grupo decide entre uma rodada e outra se continua. Depois de **toda votação que não terminou o jogo** (inclusive quando pegou um impostor e ainda há outro, depois do "acertou a palavra?") e de todo palpite errado durante a rodada (IMP-04.5), a tela do aviso pergunta **"Mais uma rodada?"**, com **"Mais uma rodada"** no rodapé e **"Encerrar"** no ícone do topo. O grupo combina em voz alta e quem está com o celular toca; não há votação no app.
    - **Mais uma rodada:** segue como "Várias rodadas", com nova rodada de dicas sem o eliminado.
    - **Encerrar:** depois da confirmação, os **impostores vencem** (IMP-06.3), e a partida conta as rodadas jogadas até ali. A confirmação também oferece "Encerrar sem vencedor" (RF-05.11).
    - Pegar todos os impostores, os impostores ficarem em número igual ou maior (IMP-06.2) ou um impostor acertar a palavra termina o jogo como em "Várias rodadas", sem a pergunta.
    - No modo online (IMP-10), a pergunta aparece só no celular do host.
- IMP-01.11 **Palavra do dicionário:** com a origem "Dicionário", a configuração mostra a escolha **"Categoria"** (RF-08.7), com as categorias que têm palavras e **"Todas (aleatório)"** (padrão), e quantas palavras ainda não saíram na sessão. Com IMP-01.3 ligada, só contam as palavras **com dica**. O botão **"Começar"** sorteia uma palavra que ainda não saiu na sessão (RF-08.3) e vai direto para a distribuição secreta. Sem palavras, o botão fica desabilitado (IMP-01.8) e a tela manda adicionar no Dicionário.
- IMP-01.12 **Mostrar as palavras possíveis** (sim/não, padrão: não; só com a origem "Dicionário"). A rodada ganha o botão **"Ver palavras possíveis"**, que mostra a todos as palavras da categoria da palavra sorteada, em ordem alfabética, sem destacar a sorteada. O palpite do impostor (IMP-04.5 e IMP-05.4) passa a ser **escolhido nessa lista**, e o app confere sozinho se acertou. A lista é a da categoria no começo da partida.
- IMP-01.13 **"Jogar de novo"**, no resultado, abre a configuração já preenchida com a da partida que acabou, inclusive o mestre e o modo offline ou online, a um toque de começar. Repetir uma partida que veio de um preset não troca a última configuração usada (IMP-01.9).

### IMP-02 — Distribuição secreta (passa e repassa)
- IMP-02.1 O app sorteia o(s) impostor(es) entre os participantes, respeitando IMP-03.3.
- IMP-02.2 Para cada participante, em sequência:
  1. Tela **"Passe o celular para Fulano"**, com **"Sou Fulano"** e **"Deslize para confirmar"**. O cartão fica fora da tela até quem recebe concluir e soltar o deslize. Toque rápido ou arraste curto mantém a confirmação aberta. Leitor de tela e teclado também podem confirmar.
  2. O topo passa de "Passe o celular para" a **"Só você olha"**. Um novo gesto no cartão **"Segure para ver o seu papel"** mostra a **palavra secreta** ou **"Você é o impostor"**, mais a **dica** se IMP-01.3 estiver ligada. Aparece **só enquanto o dedo segura** e some ao soltar. Com leitor de tela, o toque duplo alterna entre mostrar e esconder.
  3. **"Deslize para passar"** vai para o próximo; no último, **"Deslize para começar"**. O controle só funciona depois de a pessoa ver o papel.

  Os dois controles de deslizar ficam no rodapé fixo, e o cartão encolhe em tela baixa ou deitada: nome, papel e controle cabem sem rolar a partir de 320x568 *(2026-12-24)*.
- IMP-02.3 Com 2 ou mais impostores, eles **não sabem** quem são os outros impostores.
- IMP-02.4 No celular compartilhado, não há como rever a palavra depois de deslizar para passar. Antes disso, dá para segurar de novo. No modo online, quem está com o próprio celular pode rever durante a rodada (IMP-10.9).

### IMP-03 — Palavras informadas pelos jogadores (modo custom)
- IMP-03.1 Antes da distribuição, o celular passa por todos os participantes (mesmo fluxo de "passe para" + deslizar). Cada um escreve **uma palavra e uma dica**, sem que os outros vejam.
- IMP-03.2 O app sorteia **uma** das palavras para a partida.
- IMP-03.3 O app **memoriza o autor** de cada palavra. O autor da palavra sorteada **nunca pode ser impostor** naquela partida.
- IMP-03.5 **Banco de palavras da sessão:** as palavras não sorteadas **ficam guardadas** e são reutilizadas nas próximas partidas de Impostor da sessão, sem pedir palavras novas. Uma palavra sorteada não volta a ser sorteada.
- IMP-03.6 A configuração (origem "Escritas pelo grupo") e o **placar do Impostor** mostram quantas palavras ainda restam e oferecem **"Nova rodada de palavras"**, que passa o celular por todos de novo para escrever palavras novas, somadas às que restam.
- IMP-03.7 Se não restar nenhuma palavra ao iniciar uma partida, o app pede uma nova rodada de palavras automaticamente.
- IMP-03.8 Se um autor sair da sessão, suas palavras continuam no banco (ele não está jogando, então não há risco de ser impostor).
- IMP-03.4 No modo mestre, só o mestre escreve a palavra e a dica, com o mesmo cuidado de privacidade.

### IMP-04 — Rodada de dicas
- IMP-04.1 O app sorteia e exibe **quem começa**. A ordem das dicas a partir daí é combinada pelo grupo (fora do app).
- IMP-04.2 Se o timer estiver ligado (IMP-01.6), a tela da rodada exibe a contagem, parada até tocar em **Começar** (RF-04.15), com:
  - **Pausar** (botão principal, com o tempo correndo) e **Retomar** (com o tempo pausado);
  - **Reiniciar**, só com o tempo pausado ou esgotado;
  - **Fechar rodada**, que leva à acusação e votação (IMP-05).
- IMP-04.3 Ao zerar o timer, o app **avisa** (vibração e "Tempo esgotado!" na tela) e **não** encerra a rodada sozinho.
- IMP-04.4 Sem timer, a tela mostra quem começa e o botão "Fechar rodada".
- IMP-04.5 Com IMP-01.4 ligada, a tela da rodada tem o botão **"Impostor vai adivinhar"**, para quando um impostor ainda no jogo se revela e arrisca a palavra em voz alta a qualquer momento. O app pergunta quem é o jogador e se ele é mesmo impostor (o app confere) e depois "Acertou a palavra?" (com IMP-01.12, o palpite é escolhido na lista e o app confere):
  - No modo online, o impostor conectado arrisca no próprio aparelho (IMP-10.8).
  - **Sim:** os impostores vencem na hora (IMP-06.2).
  - **Não:** esse impostor é eliminado e o jogo segue (ou termina, se era o último impostor).
  - Se o jogador indicado não for impostor, o app avisa e nada muda.

### IMP-05 — Votação e eliminação
- IMP-05.1 **Votação aberta:** o grupo vota em voz alta e o mestre (ou quem estiver com o celular) marca no app **quem foi eliminado** ou **"ninguém foi eliminado"**.
- IMP-05.2 **Votação fechada:** o celular passa por cada jogador **ainda no jogo** (passa e repassa com deslizar), que escolhe em segredo um outro jogador. O mais votado é eliminado.
- IMP-05.3 **Empate** na votação fechada: **ninguém é eliminado** e o jogo segue para a próxima rodada (no modo rodada única, ver IMP-06.6).
- IMP-05.4 **Tela de eliminação:** mostra quem a maioria escolheu e se ele **era ou não impostor**.
  - Não era impostor: no modo várias rodadas, o jogo continua com nova rodada de dicas (IMP-04), sem o eliminado. No modo rodada única, os impostores vencem (IMP-06.6).
  - Era impostor e IMP-01.4 ligada: o impostor tenta adivinhar a palavra **em voz alta**, e o app pergunta "O impostor acertou a palavra?" (sim/não). Com IMP-01.12, ele escolhe a palavra na lista (ou "Não vai tentar", que conta como erro) e o app confere. No modo online, o impostor conectado responde no próprio aparelho (IMP-10.8).

### IMP-06 — Fim de jogo e resultado
- IMP-06.1 *(várias rodadas e dinâmica)* **Inocentes vencem** só quando **todos** os impostores forem eliminados (e nenhum acertou a palavra). Eliminar um impostor quando ainda há outros não encerra o jogo.
- IMP-06.2 *(várias rodadas e dinâmica)* **Impostores vencem** quando os impostores ainda no jogo forem **≥** os inocentes ainda no jogo, ou quando qualquer impostor **acertar a palavra**, ao ser eliminado (IMP-05.4) ou a qualquer momento durante a rodada (IMP-04.5).
- IMP-06.3 A tela final mostra o lado vencedor, **o motivo da vitória**, quem eram os impostores, a **palavra** e a **dica**. Motivos possíveis:
  - "Os inocentes eliminaram todos os impostores";
  - "Os impostores ficaram em número igual ou maior que os inocentes";
  - "Fulano (impostor) acertou a palavra";
  - "O impostor escapou da votação" (rodada única);
  - "O grupo encerrou sem pegar o impostor" (dinâmica, IMP-01.10).
- IMP-06.4 **Desfazer** (RF-11) vale para a última marcação de eliminação, para a resposta "acertou a palavra?" e para o "Encerrar" da duração dinâmica (IMP-01.10), que volta para a pergunta "Mais uma rodada?". É um ícone no topo, com confirmação (RF-11.3), na rodada, na eliminação e no resultado.
- IMP-06.5 A vitória é **por lado**: se um impostor vence, **todos os impostores** vencem, inclusive os já eliminados. O mesmo vale para os inocentes.
- IMP-06.6 *(rodada única)* Depois da primeira votação o jogo acaba:
  - eliminado **era o impostor**: os inocentes vencem, a menos que ele acerte a palavra (IMP-05.4);
  - eliminado **não era o impostor**, ou **ninguém foi eliminado** (empate na fechada ou "ninguém" na aberta): o impostor vence;
  - o impostor também pode adivinhar durante a rodada (IMP-04.5): acertou, vence; errou, é eliminado e os inocentes vencem.

### IMP-07 — Pontuação na sessão
- IMP-07.1 Ao fim de cada partida, os pontos de IMP-01.7 vão para **cada jogador do lado vencedor**, inclusive os já eliminados.
- IMP-07.2 A pontuação **acumula entre partidas** de Impostor na mesma sessão e aparece no placar do Impostor e no resumo da sessão (RF-01.8). No resultado da partida, o placar é um ícone no topo, **"Ver placar do Impostor"**, e voltar dele leva ao resultado; o rodapé tem **"Voltar ao menu"** e **"Jogar de novo"** (IMP-01.13); com alguma partida do Impostor na sessão, o **Histórico de partidas** (RF-09.3) também mostra **"Placar do Impostor"** no topo da lista.
- IMP-07.3 O mestre não pontua na partida em que foi mestre.

### IMP-08 — Retomada
- IMP-08.1 A partida em andamento é salva continuamente (RF-01.6): fase atual, palavra, autores, impostores, eliminados, votos já registrados e timer (pausado ao retomar).
- IMP-08.2 Ao retomar no meio da distribuição secreta ou da votação fechada, o app volta à tela **"Passe o celular para…"** do jogador da vez, nunca a uma tela com segredo exposto.

### IMP-09 — Privacidade dos segredos
- IMP-09.1 **Nenhuma tela com segredo** (palavra, papel, voto) aparece sem um gesto: segurar para ver o papel (IMP-02.2) ou deslizar para escrever e votar. Voltar ou minimizar o app esconde o segredo. No celular compartilhado, na distribuição, volta também à confirmação de quem recebe.
- IMP-09.2 A palavra, a dica e os papéis **não aparecem** em listas, histórico ou notificações antes do fim da partida.
- IMP-09.3 As telas de passa e repassa são legíveis à distância, com o nome do jogador em destaque (RNF-06).

### IMP-10 — Modo online

Vale para o Impostor começado pela Partida online (RF-10.14); pela Partida offline, ele fica só no celular do host (RF-14.16).

Com a sala online aberta (RF-14), o que é secreto acontece no aparelho de cada jogador conectado, que também acompanha a rodada, o timer, a eliminação e o resultado. O jogo é conduzido no celular do host: configuração, timer, votação aberta, desfazer, pontos e placar.

Quando participa da etapa, o host joga primeiro no próprio celular. A tela mostra "Sua vez": ele segura para ver o papel ou desliza para abrir a escrita ou o voto. Quem não vinculou um aparelho entra no passa e repassa com o aviso "Passe o celular para" e o nome.

Na distribuição, na escrita de palavras (inclusive pelo mestre) e na votação fechada, quem perde a conexão mantém o vínculo. O host vê o progresso e quem falta. Pode aguardar a reconexão ou tocar em "Mostrar neste celular" ("Escrever neste celular" para palavras). Nesse caso, aparece "Vire o celular para" e o nome antes do gesto de deslizar.

- IMP-10.1 **Distribuição secreta:** cada jogador conectado recebe a palavra (ou "Você é o impostor" e a dica) no próprio aparelho: segura para ver e usa **"Deslize para confirmar"** depois de ver. Quem usa o celular do host faz a confirmação de entrega (IMP-02.2), inclusive ao usar "Mostrar neste celular" depois de perder a conexão. O host mostra quantos já viram e quem falta.
- IMP-10.2 **Palavras dos jogadores:** cada jogador conectado escreve a palavra e a dica no próprio aparelho (IMP-03.1), ao mesmo tempo que os outros. O celular do host passa só por quem não tem aparelho, depois mostra quantos já escreveram e quem falta, com "Escrever neste celular". A partida começa quando todos escreveram.
- IMP-10.3 **Mestre:** se o mestre estiver conectado, ele escreve a palavra no próprio aparelho (IMP-03.4), e o host espera, com "Escrever neste celular". O host confere a palavra e, se faltar algo (como a dica obrigatória), o aviso aparece no aparelho do mestre.
- IMP-10.4 **Votação fechada:** cada jogador ainda no jogo vota no próprio aparelho (IMP-05.2). O host vê quantos já votaram, mas não em quem, e o resultado sai quando todos votarem. Quem não tem aparelho vota no celular do host, e "Mostrar neste celular" também serve para quem caiu.
- IMP-10.5 Enquanto não há nada da partida para o aparelho do convidado, ele vê a tela “Aguardando o anfitrião” (RF-14.14), com seu nome e uma linha que diz o que está acontecendo. Na distribuição, quem já confirmou lê "Papel visto. Esperando os outros.", e o mestre, "Os outros estão vendo o papel.", os dois com quantos já viram. Quem não está na partida lê "Tem uma partida em andamento. Você entra na próxima." Ao confirmar a saída da sala durante o jogo, ele passa a usar o celular do host (RF-14.4, RF-14.5).
- IMP-10.6 **Rodada e timer:** na rodada de dicas, o aparelho de quem joga e o do mestre mostram "Rodada N" ("Rodada de dicas" na rodada única), quem começa e quem já saiu do jogo.
  - Com o timer ligado, o aparelho mostra o mesmo tempo do host, só para ler: começa, pausa e reinicia junto. Ao zerar, mostra "Tempo esgotado!" e não vibra. O host manda o tempo a cada mudança, e o aparelho conta sozinho.
  - Com IMP-01.12, o aparelho também tem "Ver palavras possíveis". Uma lista grande demais para uma mensagem da sala (RF-14.13) fica só no celular do host.
  - Na votação aberta (IMP-05.1), enquanto o host marca o resultado, o timer sai e o aparelho mostra **"Hora de votar: combinem em voz alta quem sai."** Quem já saiu do jogo vê "Votação em andamento."
  - Na votação fechada, quem não vota (eliminado ou mestre) vê "Votação em andamento."
  - Quem entrou na sessão depois da distribuição não está na partida e continua em "Aguardando o anfitrião".
- IMP-10.7 **Eliminação e resultado:** o aparelho mostra "<nome> saiu do jogo" e se era ou não impostor, ou "Ninguém saiu". Quem foi eliminado vê "Você saiu do jogo" e continua acompanhando.
  - No fim, mostra o lado vencedor, o motivo (IMP-06.3), a palavra, quem eram os impostores e "Você venceu" ou "Você perdeu" (o mestre não vê essa linha). A palavra só vai ao aparelho do impostor nesta tela (RF-14.8).
  - Quando o host sai do resultado, o aparelho volta para "Aguardando o anfitrião".
- IMP-10.8 **Palpite do impostor:** o impostor conectado tenta a palavra no próprio aparelho, digitando (ou escolhendo na lista, com IMP-01.12).
  - **Eliminado** com IMP-01.4 ligada (IMP-05.4): o aparelho mostra "Tente adivinhar a palavra", com "Confirmar palpite" e "Não vou tentar", que conta como erro.
  - **Durante a rodada** (IMP-04.5): o impostor ainda no jogo tem o botão **"Arriscar a palavra"**, com a confirmação "Você vai se revelar como impostor. Se errar, sai do jogo." Os outros aparelhos mostram "<nome> é impostor", e o jogo espera o palpite.
  - O host confere sem diferenciar maiúsculas e acentos. Um palpite digitado que não bate pode ser erro de digitação: o celular do host mostra "<nome> chutou “<palpite>”. Acertou?", e o grupo decide. Um palpite escolhido na lista o app confere sozinho.
  - Enquanto espera, o host mostra "Esperando o palpite de <nome>", com "Responder neste celular" para quem caiu. Desfazer a resposta (IMP-06.4) volta para essa pergunta.
  - Se o impostor é o host ou não tem aparelho, o palpite continua falado, no celular do host.
- IMP-10.9 **Rever o papel:** durante a rodada, o aparelho tem **"Segure para rever o seu papel"**, igual para inocente e impostor, e mostra a palavra ou "Você é o impostor" e a dica só enquanto o dedo segura.
  - Só o aparelho que recebeu e confirmou o papel o mostra de novo, inclusive depois de recarregar a página. Quem viu no celular do host não ganha o botão, nem se entrar na sala depois. Sair da sala apaga o papel do aparelho.
  - **Host que joga:** tem o mesmo botão na rodada, só enquanto todos os outros da partida (e o mestre) estiverem conectados. Se alguém cair, o botão some.

## Regras confirmadas

Decisão de Yuiti em 2026-12-23: ver o papel e passar o celular usam o mesmo gesto da ferramenta Palavras, segurar para ver e deslizar para passar (IMP-02.2).

Decisão de Yuiti em 2026-12-24: no celular compartilhado, cada jogador confirma que recebeu o celular antes de poder segurar para ver o papel (IMP-02.2).

2026-12-24 (Yuiti, #355): dá para rever o papel durante a rodada só no próprio celular; no compartilhado continua sem rever. O host que joga também pode, enquanto todos os outros estiverem conectados (IMP-02.4, IMP-10.9).

Decisões de Yuiti na entrevista de 2026-12-04:
- É um **jogo pronto**, e não um preset montado com utilitários genéricos, porque o fluxo de votação não existe em nenhum utilitário.
- Tudo é configurado **antes** da partida: origem da palavra, mestre, número de impostores, se o impostor recebe a dica, se pode adivinhar, tipo de votação, timer e pontos.
- O palpite do impostor é **falado**, não digitado, e o app só registra se acertou. No modo online, quem tem aparelho digita (IMP-10.8, 2026-12-14).
- O app só sorteia **quem começa** a rodada de dicas. A ordem a partir daí é do grupo.
- Palavras não sorteadas são **reutilizadas** nas próximas partidas da sessão; "Nova rodada de palavras" fica no menu do jogo.
- Vitória **por lado**: inocentes só vencem eliminando todos os impostores; se um impostor vence, todos vencem. Eliminados do lado vencedor também pontuam.
- Qualquer impostor eliminado pode tentar adivinhar a palavra (com IMP-01.4 ligada).
- Se o impostor errar o palpite feito durante a rodada, ele é eliminado.
- No modo mestre, o mestre escreve uma palavra nova a cada partida; o banco da sessão (IMP-03.5) é só do modo jogadores.
- Na votação fechada ninguém vota em si mesmo, e eliminados não votam. Na votação aberta, quem marca o resultado é o mestre (ou quem estiver com o celular, se não houver mestre).

2026-12-06 (Yuiti): o Impostor sai do menu da sessão e passa a ser uma opção da "Nova partida" (IMP-01.8). A "Nova partida" fica sempre no menu, então um Impostor pode começar com uma partida de placar em andamento (RF-01.3).

2026-12-06 (Yuiti): o Impostor é configurado na própria "Nova partida", sem menu do Impostor nem tela de configuração separada (IMP-01.8). Os outros jogos prontos seguem o mesmo caminho.

2026-12-15 (Yuiti, #169): o botão "Placar do Impostor" sai da Nova partida. O placar abre pelo Histórico de partidas da sessão (IMP-07.2) e pelo "Ver placar do Impostor" do resultado.

Decisões da implementação (2026-12-04), validadas pelo Yuiti no celular em 2026-12-05:
- A dica aparece **só para o impostor**; os inocentes veem apenas a palavra.
- A dica é **obrigatória** quando o impostor a recebe (IMP-01.3) e opcional quando não recebe.
- A configuração é salva ao tocar em "Começar Impostor" (IMP-01.9).
- O jogo aparece como opção da "Nova partida" a partir de 3 jogadores; no modo mestre a configuração pede 4 (3 participantes + mestre).
- "Encerrar partida", ícone vermelho no topo na rodada, na votação aberta, no palpite e na eliminação, termina a partida sem vencedor e sem pontos (em "Mais uma rodada?", vale a IMP-01.10); ela fica no histórico como "Sem vencedor (interrompida)" (RF-05.11).
- O alerta do timer ao zerar (IMP-04.3) é **vibração** e o aviso "Tempo esgotado!" na tela, sem som. O timer é o mesmo do utilitário Timer (RF-04), com esse alerta fixo.
- Na votação aberta, o resultado é escolhido numa lista e confirmado num botão, para evitar toque acidental.
- No modo jogadores, a **dica é sempre pedida** ao escrever a palavra, porque o banco serve a várias partidas com configurações diferentes.
- A rodada de palavras passa por **todos os jogadores da sessão**; cada palavra vai para o banco assim que é salva.
- **Desfazer** uma votação fechada volta para a rodada, antes da votação: o grupo vota de novo.
- O timer salvo ao sair volta **pausado** de onde parou (IMP-08.1); o tempo não volta com o desfazer.

Decisões de 2026-12-06:
- Origem "Dicionário" (IMP-01.11), com escolha de categoria e "Todas (aleatório)". Ver [palavras.md](../funcionalidades/palavras.md).
- O Local secreto não é um jogo separado: é o Impostor com a lista de palavras possíveis (IMP-01.12) e o preset "Local secreto" ([local-secreto.md](local-secreto.md)).

2026-12-15 (Yuiti): duração **"Dinâmica"** (IMP-01.10). Entre as rodadas, o app pergunta "Mais uma rodada?"; se o grupo encerrar, os impostores vencem. Vale para o Local secreto e todos os presets do Impostor. O QR code de preset leva a opção nova, e um app antigo que o lê fica com "Várias rodadas". No modo online a pergunta fica só no host.

2026-12-17 (Yuiti): "Dinâmica" é a primeira opção da duração e o padrão do Impostor, sem preset e nos presets (preset novo e o exemplo "Local secreto"). Uma sessão que já jogou o Impostor continua com a última configuração (IMP-01.9).

2026-12-14 (Yuiti): o convidado acompanha a rodada, o timer (só para ler, sem vibrar), a eliminação e o resultado no próprio aparelho (IMP-10.6, IMP-10.7), e o impostor conectado digita o palpite nele (IMP-10.8). O placar acumulado é compartilhado conforme RF-14.14.

2026-12-24 (Yuiti, #353): a origem padrão das palavras passa a ser "Dicionário" (IMP-01.1), para uma sessão nova começar em um toque. Uma sessão com configuração guardada (IMP-01.9) e os presets continuam com a deles. O motivo do botão apagado fica no rodapé (IMP-01.8).

2026-12-24 (Yuiti): em "Mais uma rodada?", o "Encerrar" é o ícone vermelho do topo, como nos outros jogos (IMP-01.10). O "Errou" do palpite fica em vermelho, e o placar do Impostor é um ícone no topo do resultado (IMP-07.2).

2026-12-24 (Yuiti): "Pausar" toma o lugar de "Reiniciar" como botão principal do timer da rodada (IMP-04.2).

Decisões da implementação (2026-12-15), a validar:
- A pergunta também aparece depois de um palpite errado durante a rodada (IMP-04.5), porque ele também leva a uma rodada nova.

Decisões da implementação (2026-12-06), a validar:
- Sem dica para o impostor (IMP-01.3 desligada), a origem "Dicionário" aceita palavras sem dica.
- O timer da rodada vai até 15 minutos.

## Fluxo de telas

```
[Menu principal] ── "Nova partida" ─► Jogo "Impostor" (3+ participantes)
   └─► [Nova partida] com a configuração do Impostor (duração, origem da palavra, mestre ou categoria,
        nº de impostores, dica, adivinhar, votação, timer, pontos)
         └─ "Começar Impostor"
         ├─ origem = Jogadores ─► (só se o banco estiver vazio) [Passe para X ► deslizar ► escrever palavra + dica] × N
         ├─ origem = Mestre ───► [Passe para o mestre ► deslizar ► escrever palavra + dica]
         └─ origem = Dicionário ─► (categoria ou "Todas") sorteia palavra + dica
         ▼
       [Passe para X ► Sou X: deslizar para confirmar ► segurar para ver o papel ► deslizar para passar] × N
         ▼
   ┌─► [Rodada de dicas] (quem começa, timer: reiniciar / pausar / encerrar rodada, "Impostor vai adivinhar" ─► acertou? ─► [Resultado])
   │     ▼
   │   [Votação] aberta: marcar eliminado/ninguém · fechada: [Passe para X ► deslizar ► votar] × vivos
   │     ▼
   │   [Eliminação] (quem saiu, era/não era impostor, "acertou a palavra?"; na dinâmica, "Mais uma rodada?")
   └──── jogo continua (várias rodadas; na dinâmica, com "Mais uma rodada"; "Encerrar" ─► [Resultado])
         ▼ fim
       [Resultado] (vencedor, motivo, impostores, palavra, dica, pontos) ─► "Jogar de novo" ─► a mesma configuração, ou "Voltar ao menu" ─► [Menu principal]; ícone do topo ◄─► [Placar do Impostor]

[Placar do Impostor]: pontos acumulados, palavras restantes, "Nova rodada de palavras"
```

## Plano de entregas

Uma PR por etapa:

1. **3a — Núcleo e distribuição:** domínio puro (configuração, sorteio de impostores, regra do autor, condições de vitória) com testes; tela de configuração; modo mestre; passa e repassa com deslizar; tela de revelação.
2. **3b — Rodadas:** rodada de dicas com quem começa e timer; votação aberta; tela de eliminação; "acertou a palavra?" na eliminação e pelo botão "Impostor vai adivinhar"; tela de resultado com o motivo da vitória.
3. **3c — Completo:** modo palavras dos jogadores com banco da sessão e "Nova rodada de palavras" (IMP-03); votação fechada com empate; pontuação acumulada na sessão; retomada segura (IMP-08); desfazer.

## Itens em aberto

Nenhum no momento.
