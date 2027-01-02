# Quem sou eu?

> Prefixo: QSE · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-01 (jogadores da sessão), RF-08 (dicionário), RF-04 (timer), RF-11 (desfazer), RF-14 (sala online)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo do jogo

Cada jogador recebe um personagem que todos veem, menos ele. Na sua vez, ele faz perguntas de sim ou não para descobrir quem é. Quem acerta sai da roda. A colocação final sai da rodada do acerto, com desempate pelo tempo usado, e o jogo acaba quando só falta um, que perde, ou com 3 acertos (QSE-01.5).

- Roda no passa e repassa, **100% offline** (RNF-01), ou com cada um no próprio celular pela sala online (QSE-07), com os jogadores da **sessão ativa**, na ordem da tela Jogadores.
- Começa pela Nova partida, como o Impostor e a Fodinha, e roda numa tela própria (template T4 do [guia de interface](../../interface.md)), com vez e colocação próprias, sem placar da partida.

## Requisitos

### QSE-01 — Começar o jogo
- QSE-01.1 **"Quem sou eu?"** pede 2 ou mais jogadores (RF-10.13) e aparece no seletor "Jogo" da **Nova partida**, se estiver marcado em Presets ([RF-10.8](../funcionalidades/presets.md)). Escolhido, a tela troca a configuração de placar por uma explicação curta e pelas opções abaixo, com o botão **"Começar Quem sou eu?"**. Com um jogo em andamento (um por sessão, RF-01.3), as opções dão lugar a **"Continuar Quem sou eu?"**, que também fica na aba Jogar.
- QSE-01.2 Antes de começar, o grupo escolhe em **"De onde vêm os personagens"** (RF-08.11): **"Dicionário"** ou **"Escritos pelo grupo"** (padrão, QSE-02).
- QSE-01.3 Do dicionário, o app sorteia um personagem diferente para cada jogador, de uma categoria à escolha; a sugerida é **"Personagens"**, da lista inicial ([RF-08.4](../funcionalidades/palavras.md)). Os sorteados ficam marcados na sessão e só voltam quando os novos acabarem, como no RF-08.3. Se os inéditos acabarem durante a distribuição, os sorteios restantes contam para o novo ciclo da categoria. Um personagem só aparece uma vez por partida. Se a categoria tiver menos palavras diferentes que jogadores, o jogo não começa e a tela avisa.
- QSE-01.4 **"Usar timer por vez"** vem ligado, com **1:00**. Os botões − e + mudam o tempo, de 10 s a 1 h, como no Timer (RF-04.5); desligado, o jogo não tem timer. O timer volta ao tempo cheio a cada vez, começa conforme o QSE-04.10 e, ao zerar, só vibra e mostra "Tempo esgotado!": a vez não passa sozinha.
- QSE-01.5 Com 5 ou mais jogadores, **"O jogo termina quando"**: **"Só faltar um"** ou **"3 acertarem"** (padrão, QSE-05.3). Com menos jogadores, a opção não aparece e vale "Só faltar um".
- QSE-01.6 Com "Escritos pelo grupo" em "Sorteado" ou "Ordem da sala", a opção **"Mostrar os personagens já escolhidos"** (QSE-02.3) vem ligada. Na "Surpresa", a lista fica oculta para manter o sorteio em segredo.
- QSE-01.7 Com "Escritos pelo grupo", **"Para quem você escreve"** oferece **"Surpresa"** (padrão), que sorteia o destinatário e só revela na distribuição, **"Sorteado"**, que sorteia e mostra o nome a quem escreve, e **"Ordem da sala"**, que dá o próximo da sessão e mostra o nome. Jogos salvos sem o sorteio usam a ordem da sala.

### QSE-02 — Personagens escritos pelos jogadores
- QSE-02.1 Cada jogador escreve em segredo um personagem, uma pessoa que todos conhecem ou alguém famoso, para outro jogador conforme QSE-01.7. Cada um recebe um personagem feito por outra pessoa. Na ordem da sala, o último escreve para o primeiro.
- QSE-02.2 Para cada um, o app mostra "Passe o celular" (deslizar para revelar) com o aviso "Escolha em segredo. <destinatário>, nada de espiar!", depois o campo **"Quem <destinatário> vai ser?"**, com **"Pessoa real ou personagem"** no campo e a dica "Escolha alguém que todo mundo conheça.", e **"Salvar personagem"**. Em "Sorteado" e "Surpresa", o aviso pede que o jogador escolha em segredo. Na "Surpresa", o campo é **"Qual personagem você escolhe?"**. Minimizar o app ou sair da tela esconde o campo e volta para "Passe o celular", sem perder o texto se a tela continuar aberta. Depois do último, começa a distribuição.
- QSE-02.3 Com a opção do QSE-01.6 ligada, a lista **"Já escolhidos"** fica abaixo do campo, sempre à vista, sem segurar: cada personagem já salvo com o nome de quem o recebeu, como "Bia: Batman". A linha de quem escreve aparece sempre como "???". No passa e repassa, a lista só aparece depois de deslizar e some junto com o campo. O app não bloqueia nem avisa nomes repetidos. Jogos salvos sem a opção continuam com ela desligada.

### QSE-03 — Distribuição
- QSE-03.1 O celular mostra para a mesa, na ordem da roda, **"<nome>, não olhe!"** e o cartão **"Segure para mostrar à mesa"**: o personagem dele aparece só enquanto o dedo segura.
- QSE-03.2 **"Deslize para o próximo"** passa para o seguinte; no último, **"Deslize para começar o jogo"** dá a vez ao primeiro da roda. O controle só funciona depois de mostrar o personagem.

### QSE-04 — A vez
- QSE-04.1 No topo, **"Vez de <nome>"** em letra grande. Abaixo, os outros jogadores da roda, recolhidos (QSE-04.9), e **"Já acertaram"**, na colocação do momento (QSE-05.1), que ainda pode mudar até a rodada acabar.
- QSE-04.2 Sem limite de perguntas. Resposta "não" passa a vez: **"Passar a vez após “não”"**, no rodapé.
- QSE-04.3 O palpite é confirmado pelo grupo: **"Errou"** passa a vez.
- QSE-04.4 **"Acertou"** tira o jogador da roda e passa a vez ao seguinte que ainda não acertou.
- QSE-04.5 O alerta do timer da vez só vibra, como na rodada de dicas do Impostor.
- QSE-04.6 Uma **rodada** é uma volta completa da roda: todos os que ainda não acertaram têm uma vez. A tela mostra **"Rodada N"** acima da vez.
- QSE-04.7 O app soma o **tempo de cada jogador** em todas as suas vezes, mesmo sem o timer: de quando a vez começa até "Acertou", "Errou" ou "Passar a vez após “não”". A contagem para com o app minimizado ou fora da tela.
- QSE-04.8 Abaixo de "Vez de <nome>", **"Próximo: <nome>"** mostra, com a cor do jogador (RF-01.15), quem joga em seguida, já pulando quem acertou. A linha some na última vez do jogo (QSE-05.3).
- QSE-04.9 **Personagens ocultos no passa e repassa:** **"Exibir outros jogadores"** abre e fecha a lista, com as regras do QSE-07.8. Cada linha mostra o nome e "•••", e o personagem aparece só enquanto alguém segura **aquela linha**, com as mesmas regras de esconder do QSE-07.6. É um por vez porque o celular é de todos: um botão para a lista inteira mostraria também o personagem de quem segura. O de quem está na vez não aparece, como no celular do host quando essa pessoa joga por ele (QSE-07.2).
- QSE-04.10 **Começo do timer:** na primeira vez, ele espera "Começar" (RF-04.15). Depois, **"Passar a vez após “não”"**, "Errou" e "Acertou" já deixam o timer da vez seguinte correndo, no passa e repassa e na sala online. Desfazer ou voltar para a tela deixa o timer parado no tempo cheio, à espera de "Começar".

### QSE-05 — Fim
- QSE-05.1 Quando sobra um só jogador, o jogo acaba: quem sobrou fica em último e **perde** (no celular do host, faixa verde "<nome> perdeu! Era <personagem>."; os convidados veem só a colocação final), mesmo que ainda fosse jogar na rodada. Na **colocação final**, fica na frente quem acertou em uma rodada anterior; na mesma rodada, quem usou menos tempo no total, em segundos inteiros; no empate, quem acertou antes. Cada um que acertou aparece com a rodada e o tempo, como "Rodada 3 · 1:42".
- QSE-05.2 **"Jogar de novo"** volta para a escolha dos personagens e mantém as opções do QSE-01.2, do QSE-01.4, do QSE-01.5 e do QSE-01.7; **"Voltar ao menu"** encerra e volta ao menu da sessão.
- QSE-05.3 Com **"3 acertarem"**, depois do terceiro acerto a rodada em andamento vai até o fim, com o aviso **"Última rodada"**, e então o jogo acaba. Quem acertar até lá entra na colocação e pode chegar ao pódio pelo tempo. Quem não acertou aparece no fim, com o personagem e "Não acertou", sem posição e sem a faixa de quem perdeu.
- QSE-05.4 **O resultado fica guardado** assim que o jogo acaba, mesmo sem tocar em "Voltar ao menu": entra no histórico (RF-09.6), no resumo da sessão (RF-01.8), nas estatísticas do perfil (RF-18.6) e no ranking (RF-02.3), com o nome "Quem sou eu?". **Vence o 1º lugar.** No ranking, a nota de pontos é igual à de posição, porque o jogo não tem pontos, e quem não acertou divide a posição logo depois do último que acertou. "Desfazer" a última jogada tira o resultado.

### QSE-06 — Salvar, desfazer e encerrar
- QSE-06.1 O jogo em andamento fica salvo na sessão e volta igual ao reabrir o app (RF-01.6), inclusive na escrita e na distribuição. Os jogadores e os nomes ficam como estavam ao começar.
- QSE-06.2 **"Desfazer"** volta a última jogada (personagem escrito, próximo da distribuição, passar a vez, acertou), um nível só, como no RF-11.2, e pede confirmação (RF-11.3). Fica no topo também na colocação final. Desfeita a jogada, a rodada e os tempos voltam a ser os daquele momento. Enquanto os aparelhos escrevem ao mesmo tempo (QSE-07.3), fica desabilitado.
- QSE-06.3 **"Encerrar"**, ícone no topo, pede confirmação e tira o jogo da sessão, sem colocação e sem ir para o histórico.

### QSE-07 — Modo online
Com a [sala online](../funcionalidades/modo-online.md) aberta, o jogo é o mesmo, conduzido no celular do host.

- QSE-07.1 **Cada celular mostra os personagens dos outros**, a vez, o próximo, a rodada e quem já acertou, com a rodada e o tempo de cada um, e nunca o personagem do dono: o aparelho nem o recebe antes de ele acertar (RF-14.8). No fim, todos veem a colocação. Até o host tocar em "Voltar ao menu", ela reaparece quando o aparelho está livre de ferramentas, do aviso da vez de Palavras ou de uma nova partida aberta. As respostas, os palpites, o timer, "Desfazer" e "Encerrar" ficam no host; passar a vez também pode ser no aparelho de quem joga (QSE-07.11).
- QSE-07.2 **No celular do host**, o personagem do host fica sempre escondido. O de quem está na vez aparece quando esse jogador está com o próprio aparelho conectado; sem aparelho, ele joga pelo celular do host (RF-14.5) e o dele também fica escondido.
- QSE-07.3 Com "Escritos pelo grupo", **todos escrevem ao mesmo tempo** no próprio aparelho, com o destinatário definido pelo QSE-01.7. Quem já enviou vê **"Personagem enviado"** e quem falta. A lista "Já escolhidos" (QSE-02.3) aparece antes e depois de enviar e se atualiza conforme os outros enviam, sem apagar o que a pessoa digita; o aparelho nunca recebe o personagem do dono (RF-14.8). Com a opção desligada, ninguém vê o que os outros escreveram. O host escreve no dele, que depois passa por quem não tem aparelho ("Passe o celular") e então mostra **"2 de 5 já escreveram"** e quem falta, com a mesma lista, sem o personagem do host nem os de quem não tem aparelho ou foi o último a escrever neste celular. Se alguém caiu, **"Escrever neste celular"** passa este celular por todos os que faltam.
- QSE-07.4 Com todos os outros jogadores conectados, a distribuição vira a tela **"Personagens prontos"**, com **"Começar o jogo"**. Se faltar algum aparelho, vale a distribuição do QSE-03. Até a primeira vez, o convidado lê **"Veja quem são os outros. O seu fica escondido."** acima da lista de jogadores (QSE-07.12).
- QSE-07.5 A sala tem um jogo online por vez (FRA-01.4): com o Impostor, Adivinhe a frase, Meu top 5, Ordem Secreta ou Quem é mais provável? em andamento na sala, "Quem sou eu?" não começa pela Partida online, e um que já estava em andamento segue só no celular do host. Começado pela Partida offline, ele fica sempre só no celular do host (RF-14.16).
- QSE-07.6 **Segurar para ver:** nos celulares dos convidados e no do host, os nomes dos jogadores ficam à vista e o personagem dos outros aparece como "•••". Ele só é mostrado enquanto a pessoa segura: a linha do jogador, na lista do QSE-07.12. É assim para ninguém ler o próprio personagem no celular do vizinho. Soltar o dedo, sair da tela ou minimizar o app esconde de novo; com leitor de tela, o toque duplo alterna. O personagem do dono continua "???", mesmo segurando. Quem já acertou e a colocação final ficam sempre à vista.
- QSE-07.7 **Personagem de quem está na vez, no host:** fica na linha dele, marcada com **"Na vez"**, na lista do QSE-07.8. Quando essa pessoa joga pelo celular do host (QSE-07.2), a linha mostra "???" e não dá para segurar.
- QSE-07.8 **Lista no host:** durante o jogo, o celular do host mostra a mesma lista do convidado (QSE-07.12), sempre à vista, com quem já acertou, quem está na vez e o próprio host, como "Você". No passa e repassa sem sala, **"Exibir outros jogadores"** abre a lista dos demais jogadores da roda, sem repetir quem está na vez; aberta, o botão vira **"Esconder outros jogadores"**. Ela começa fechada, continua como a pessoa deixar quando a vez muda, e cada personagem é visto separado (QSE-04.9). Sem outros jogadores na roda, o botão não aparece.
- QSE-07.9 No aparelho de quem joga em seguida, inclusive no do host, a linha do QSE-04.8 vira **"Você é o próximo"**.
- QSE-07.10 **Timer nos convidados:** com o timer ligado (QSE-01.4), todos os convidados veem, só para ler, o tempo da vez que está no celular do host, abaixo do nome de quem joga. Ele acompanha começar, pausar, retomar e reiniciar; parado, mostra **"Timer parado"** e, ao zerar, "Tempo esgotado!", sem vibrar.
- QSE-07.11 **Passar a vez no próprio aparelho:** o convidado que está na vez tem **"Passar a vez"** no rodapé, para quando não sabe mais o que perguntar. Vale como "Passar a vez após “não”" do host (QSE-04.2): conta o tempo, começa o timer da vez seguinte (QSE-04.10) e pode ser desfeito no host. Se o host estiver em outra tela do app, a vez passa e o timer espera "Começar". O toque repetido ou atrasado, de outra vez, não conta.
- QSE-07.12 **Lista de jogadores do convidado:** todos ficam juntos numa lista só, sempre à vista, com a frase **"Segure um nome para ver o personagem."** Primeiro vem quem já acertou, em verde, com a colocação, a rodada, o tempo e o personagem; depois, quem está na roda, com "•••". Segurar a linha de um jogador mostra só o personagem dele, com as regras de esconder do QSE-07.6. A linha de quem está na vez tem borda e **"Na vez"**; a do dono do aparelho diz **"Você"** e continua "???".

## Fluxo de telas

```
[Nova partida] "Quem sou eu?" ──► origem dos personagens, destinatário e timer ──► "Começar Quem sou eu?" ──► [Quem sou eu?]
   ├─ jogadores escrevem: "Passe o celular" ──► "Quem <destinatário> vai ser?" ou "Qual personagem você escolhe?" ──► "Salvar personagem" (um por jogador)
   │    (sala online: todos ao mesmo tempo, cada um no próprio celular ──► o host vê quem falta)
   └─ distribuição: "<nome>, não olhe!" ──► "Segure para mostrar à mesa" ──► "Deslize para o próximo" / "Deslize para começar o jogo"
      (sala online com todos conectados: "Personagens prontos" ──► "Começar o jogo")
[Quem sou eu?] vez: próximo, "Exibir outros jogadores" (segurar para ver), timer opcional
   ├─ sala online: no host e no convidado, a lista com "Segure um nome para ver o personagem."; no celular de quem está na vez, "Passar a vez"
   ├─ "Acertou" / "Errou" / "Passar a vez após “não”"
   ├─ "Desfazer" e "Encerrar" (ícones no topo, com confirmação)
   └─ sobra um, ou acaba a rodada com 3 acertos ──► colocação final (vai para o histórico) ──► "Jogar de novo" / "Voltar ao menu"
```

## Regras confirmadas

- 2026-12-17 (Yuiti). O jogo segue a proposta da issue #115 e fica numa tela própria.
- 2026-12-23 (Yuiti). O jogo começa pela Nova partida, como a Fodinha (issue #254). O preset próprio fica fora desta etapa.
- 2026-12-23 (Yuiti). No modo online, o personagem dos outros fica oculto e aparece ao segurar (QSE-07.6).
- 2026-12-23 (Yuiti). Na distribuição, segurar mostra o personagem e deslizar passa para o próximo, como na ferramenta Palavras (QSE-03).
- 2026-12-24 (Yuiti). Tela da vez com o próximo, a caixa do personagem de quem está na vez, só enquanto a pessoa segura, e os outros jogadores recolhidos (QSE-04.8, QSE-07.7 a QSE-07.9; no convidado, vale a lista do QSE-07.12; issues #306, #308 e #309).
- 2026-12-24 (Yuiti). Na sala online, todos escrevem os personagens ao mesmo tempo (QSE-07.3).
- 2026-12-24 (Yuiti). A colocação sai da rodada do acerto, com desempate pelo tempo total (QSE-05.1).
- 2026-12-24 (Yuiti). O jogo pode terminar com 3 acertos, e a rodada do terceiro vai até o fim (QSE-05.3).
- 2026-12-24 (Yuiti). Quem escreve vê os personagens já escolhidos para os outros, sempre à vista, com o próprio escondido e a opção ligada por padrão (QSE-02.3), exceto na "Surpresa" (QSE-01.7).
- 2026-12-24 (Yuiti). O tempo do timer por vez é editável, com padrão de 1 min, e "Escritos pelo grupo" e "3 acertarem" vêm marcados (QSE-01.2, QSE-01.4 e QSE-01.5).
- 2026-12-24 (Yuiti). O convidado também vê o timer da vez, que começa sozinho quando o host passa a vez (QSE-04.10 e QSE-07.10).
- 2026-12-24 (Yuiti). O convidado da vez pode passá-la no próprio celular (QSE-07.11), e a colocação final dele não tem a faixa verde de quem perdeu (QSE-05.1).
- 2026-12-24 (Yuiti). Na colocação final, "Desfazer" fica no topo, e não no rodapé (QSE-06.2).
- 2027-01-01 (Yuiti). O grupo escolhe para quem cada um escreve, com "Surpresa" como padrão. Nela, a lista "Já escolhidos" fica oculta para não entregar o sorteio, e um personagem pode se repetir sem aviso (QSE-01.6 e QSE-01.7).
- 2026-12-24 (Yuiti). No passa e repassa, os personagens dos outros também ficam ocultos, como no modo online (QSE-04.9).
- 2026-12-24 (Yuiti). No convidado, quem já acertou e quem ainda joga ficam na mesma lista, antes e durante o jogo, e segurar a linha mostra só aquele personagem (QSE-07.12; issue #358).
- 2026-12-25 (Yuiti). No modo online, a lista de jogadores do host é igual à do convidado (QSE-07.7 e QSE-07.8).

Decisões da implementação (2026-12-24), a validar com o Yuiti:
- No passa e repassa, segurar mostra um personagem por vez, e não a lista inteira, e o de quem está na vez não aparece (QSE-04.9).
- O 1º lugar conta como vitória no histórico, no resumo, nas estatísticas e no ranking, e a posição faz as vezes dos pontos (QSE-05.4).

## Itens em aberto

1. Preset próprio do jogo, como o Impostor e a Fodinha.
2. Confirmar com o Yuiti a aba Jogar sem o botão "Quem sou eu?", só com "Continuar Quem sou eu?" (QSE-01.1).
