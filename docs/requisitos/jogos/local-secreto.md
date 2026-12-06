# Local secreto

> Prefixo: LOC · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-01 (jogadores da sessão), RF-03.6 (tela "Passe o celular para…"), RF-04 (timer), RF-05 (placar da sessão), RF-06.1 (sorteio de quem começa), RF-08 (dicionário de palavras), RF-11 (desfazer), RF-01.8 (resumo da sessão)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo do jogo

Jogo pronto de perguntas com segredo. O app sorteia um **lugar** e mostra esse lugar a todos os jogadores, exceto ao(s) **espião(ões)**, que recebem "Você é o espião". Os jogadores fazem perguntas uns aos outros sobre o lugar, sem entregá-lo, para descobrir quem é o espião. O espião tenta descobrir o lugar pelas respostas sem se denunciar.

- Roda no modo **standalone (passa e repassa)** e **100% offline** (RNF-01).
- Usa os jogadores da **sessão ativa**. **Não há mestre:** o app sorteia o lugar e todos jogam.
- Os lugares vêm do **dicionário de palavras** (RF-08), categoria **"Lugares"** por padrão.
- Reaproveita o fluxo do [Impostor](impostor.md): passa e repassa com deslizar, votação, timer da rodada, retomada e privacidade. A lógica comum aos dois jogos fica em TypeScript puro, compartilhada, e não duplicada ([geral.md §6](../geral.md)).

## Requisitos

### LOC-01 — Configuração da partida
Todas as opções são definidas **antes** da partida, em uma tela de configuração.

- LOC-01.1 **Categoria** do dicionário (RF-08) de onde sai o lugar. Padrão: **"Lugares"**. A opção **"Todas (aleatório)"** sorteia uma categoria a cada partida.
- LOC-01.2 **Número de espiões:** 1 (padrão) ou 2. A opção de 2 espiões só aparece com **7 ou mais** jogadores.
- LOC-01.3 **Timer da rodada de perguntas:** ligado (padrão) ou desligado, e a duração (padrão: **8 minutos**).
- LOC-01.4 **Tipo de votação:** aberta ou fechada (LOC-05).
- LOC-01.5 **Pontuação:** pontos por vitória dos inocentes (padrão: **1**) e do espião (padrão: **2**).
- LOC-01.6 **Mínimo de 4 jogadores.** Com menos, o jogo não é oferecido.
- LOC-01.7 A última configuração usada fica salva na sessão e vem preenchida na próxima partida.

### LOC-02 — Sorteio do lugar
- LOC-02.1 O app sorteia um lugar da categoria escolhida (LOC-01.1).
- LOC-02.2 Um lugar sorteado **não se repete** nas partidas seguintes até todos os lugares da categoria terem saído; aí a categoria recomeça.
- LOC-02.3 A mesa pode **desligar e adicionar** lugares pelo dicionário (RF-08). A categoria "Lugares" já vem com estes 30 lugares:
  - **Comida:** Padaria, Pastelaria, Churrascaria, Sorveteria, Feira livre.
  - **Festas:** Festa junina, Desfile de escola de samba, Casamento, Aniversário infantil.
  - **Esporte e natureza:** Campinho de futebol, Estádio em dia de clássico, Quiosque na praia, Cachoeira, Fazenda, Acampamento.
  - **Passeios:** Zoológico, Aquário, Parque de diversões, Cinema, Museu, Biblioteca, Shopping.
  - **Cidade e serviços:** Rodoviária, Metrô na hora do rush, Academia, Salão de beleza, Farmácia, Consultório do dentista, Pet shop, Corpo de bombeiros.

### LOC-03 — Distribuição secreta (passa e repassa)
- LOC-03.1 O app sorteia o(s) espião(ões) entre os jogadores.
- LOC-03.2 Para cada jogador, em sequência, o mesmo fluxo do Impostor (IMP-02.2): **"Passe o celular para Fulano"**, deslizar para revelar, revelação e **"Confirmar"**.
- LOC-03.3 A revelação mostra **só o lugar** (sem função ou personagem) ou **"Você é o espião"**.
- LOC-03.4 Com 2 espiões, eles **não sabem** quem é o outro.
- LOC-03.5 Não há como rever o lugar depois de confirmar.

### LOC-04 — Rodada de perguntas
- LOC-04.1 O app sorteia e exibe **quem começa** a perguntar (RF-06.1). Depois, quem responde faz a próxima pergunta; a ordem é combinada pelo grupo, fora do app.
- LOC-04.2 Com o timer ligado (LOC-01.3), a tela mostra a contagem com **Reiniciar**, **Pausar / retomar** e **Encerrar rodada**, como no Impostor (IMP-04.2). Ao zerar, o app avisa (vibração e "Tempo esgotado!") e **não** encerra a rodada sozinho (IMP-04.3).
- LOC-04.3 Sem timer, a tela mostra quem começa e o botão "Encerrar rodada".
- LOC-04.4 A tela da rodada tem **"Ver lugares possíveis"**, que mostra a todos os lugares da categoria da partida (com "Todas", os da categoria sorteada). O lugar sorteado não aparece destacado.
- LOC-04.5 **"Espião vai adivinhar"**, a qualquer momento da rodada: o app pergunta quem é o jogador e confere se ele é espião. Se for, ele escolhe o lugar na lista de LOC-04.4 e o app confere:
  - **Acertou:** os espiões vencem.
  - **Errou:** os inocentes vencem.
  - Se o jogador indicado não for espião, o app avisa e nada muda.
- LOC-04.6 "Encerrar rodada" leva à votação (LOC-05).

### LOC-05 — Votação
- LOC-05.1 **Votação aberta** e **fechada** funcionam como no Impostor (IMP-05.1 e IMP-05.2). **Empate** na fechada: ninguém é eliminado (IMP-05.3).
- LOC-05.2 A tela de eliminação mostra quem a maioria escolheu e se ele **era ou não espião**.
- LOC-05.3 Era espião: ele ainda pode tentar o lugar, escolhendo na lista de LOC-04.4. Acertou, os espiões vencem; errou, os inocentes vencem.
- LOC-05.4 Não era espião, ou ninguém foi eliminado: os espiões vencem.

### LOC-06 — Fim de jogo e resultado
- LOC-06.1 O jogo tem **uma rodada só**: termina na primeira votação ou no palpite do espião (LOC-04.5).
- LOC-06.2 Com 2 espiões, a vitória é **por lado**: se um espião vence, os dois vencem. Basta pegar um espião na votação para os inocentes vencerem, a menos que ele acerte o lugar.
- LOC-06.3 A tela final mostra o lado vencedor, o motivo, quem era o espião e o lugar. Motivos possíveis:
  - "Fulano (espião) acertou o lugar";
  - "Fulano (espião) errou o lugar";
  - "Os inocentes pegaram o espião";
  - "O espião escapou da votação".
- LOC-06.4 **Desfazer** (RF-11) vale para a marcação da votação aberta e para o palpite do espião.

### LOC-07 — Pontuação na sessão
- LOC-07.1 Ao fim da partida, os pontos de LOC-01.5 vão para **cada jogador do lado vencedor**.
- LOC-07.2 Os pontos **acumulam entre partidas** na sessão e aparecem no placar e no resumo da sessão (RF-01.8).

### LOC-08 — Retomada e privacidade
- LOC-08.1 A partida em andamento é salva continuamente (RF-01.6), como no Impostor (IMP-08): fase, lugar, espiões, votos e timer (pausado ao retomar). Ao retomar no meio de um passa e repassa, o app volta à tela "Passe o celular para…".
- LOC-08.2 Valem as mesmas regras de privacidade do Impostor (IMP-09): nenhum segredo sem deslizar, e o lugar e os espiões não aparecem em listas ou histórico antes do fim da partida.

## Fluxo de telas

```
[Nova partida] ──► "Local secreto" (4+ jogadores), configurado ali, como o Impostor (IMP-01.8) ──► "Começar Local secreto"
   ──► [Distribuição secreta] (passa e repassa) ──► [Rodada de perguntas] ("Ver lugares possíveis", "Espião vai adivinhar")
   ──► [Votação aberta ou fechada] ──► [Eliminação] ──► (espião pego: [Palpite do lugar]) ──► [Resultado] ──► [Menu principal]
```

## Regras confirmadas

Decisões de Yuiti em 2026-12-06:
- O lugar é **sorteado pelo app**, sem mestre, e sai do dicionário de palavras (RF-08), categoria "Lugares", com a escolha de categoria e "Todas (aleatório)".
- Os 30 lugares de LOC-02.3 são a base inicial, montada do zero, sem copiar a lista de nenhum jogo comercial.
- 1 espião por padrão, 2 a partir de 7 jogadores; mínimo de 4 jogadores.
- Cada jogador recebe **só o lugar**, sem função ou personagem.
- O espião pode adivinhar **a qualquer momento**, escolhendo o lugar numa lista, e o app confere sozinho.
- Rodada única, votação aberta ou fechada, pontos 1 (inocentes) e 2 (espião).
- O jogo fica em **Nova partida**, ao lado do Impostor.

## Itens em aberto

- **Modo online (RF-14):** levar a distribuição secreta e a votação fechada para o aparelho de cada jogador, como no Impostor (IMP-10).
