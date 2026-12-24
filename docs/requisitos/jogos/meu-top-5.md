# Meu top 5

> Prefixo: TOP · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-04 (timer), RF-05 (placar), RF-11 (desfazer) e a [sala online](../funcionalidades/modo-online.md) (RF-14)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

## Resumo do jogo

O grupo escolhe um tema, e cada jogador escreve 5 itens sobre ele. Cada um recebe os itens de outro jogador e, na sua vez, põe em ordem de 1 a 5, em segredo. Os outros tentam adivinhar essa ordem.

- Só existe com a **sala online** aberta: cada um escreve, ordena e adivinha no próprio aparelho, ao mesmo tempo. Quem não tem aparelho usa o do host.
- É uma partida da sessão, por jogador e sem turno (RF-03.8). Entra no histórico (RF-09), no resumo e no ranking (RF-02.3) com o nome "Meu top 5".

## Requisitos

### TOP-01 — Começar ou continuar
- TOP-01.1 O **"Meu top 5"** fica na Partida online (RF-10.14) e só começa com a sala da sessão aberta. O jogo pede 2 ou mais jogadores (RF-10.13). O host também joga.
- TOP-01.2 **"Tema"** é um texto livre de até 60 letras. Tocar num dos exemplos preenche o campo.
- TOP-01.3 **"Tempo de cada vez"**: editável de 10 segundos a 1 hora, com 2 minutos de padrão. **"Pontos de quem ordena"**: ver TOP-04.2. O tempo, a pontuação e o destinatário (TOP-01.6) da última partida da sessão voltam preenchidos.
- TOP-01.4 A partida fica salva no host a cada jogada (RF-01.6). Com uma em andamento, a aba Jogar e a Partida online mostram **"Continuar Meu top 5"**. Se a sala fechar no meio, o grupo termina a partida no celular do host. Vale a regra de um jogo online por vez (FRA-01.4): o jogo não começa com o Impostor ou Adivinhe a frase em andamento, nem eles com o Meu top 5. Com o Meu top 5 em andamento, a Campainha online não abre (RF-19.5) e Quem sou eu? segue só no celular do host (QSE-07.5).
- TOP-01.5 Jogam todos os jogadores da sessão. Quem entra depois só joga na próxima partida.
- TOP-01.6 **"Para quem você escreve"**: **"Surpresa"** (padrão) sorteia e só conta na revelação; **"Sorteado"** sorteia e mostra o nome a quem escreve; **"Ordem da sala"** dá o próximo jogador da sessão, com o nome na tela, e o último escreve para o primeiro. Só quem escreve vê o nome.

### TOP-02 — Escrever os itens
- TOP-02.1 Cada jogador escreve 5 itens de até 40 letras, todos diferentes (maiúsculas e acentos não contam).
- TOP-02.2 No celular do host, o app pede para passar o aparelho a cada jogador sem aparelho ligado (RF-14.5). Para quem caiu ou ficou sem bateria, o host toca em **"Jogar neste celular"**, que vale até a fase acabar.
- TOP-02.3 Quando todos enviam, cada um recebe os itens de **outro** jogador, conforme TOP-01.6, nunca os próprios, em ordem embaralhada. Se alguém sai durante a escrita, quem escrevia para ele passa a escrever para o seguinte.

### TOP-03 — A vez
- TOP-03.1 A vez segue a ordem dos jogadores na sessão. Quem tem a vez arrasta os itens que recebeu, pela alça à direita, até ficarem do 1º ao 5º lugar. Fora da alça, a tela rola normalmente. Sem arrastar, o leitor de tela e as setas do teclado movem o item uma posição por vez. A ordem é secreta e só vai para os outros aparelhos na revelação (RF-14.8).
- TOP-03.2 Os outros montam o palpite do mesmo jeito, cada um em segredo. Quem escreveu os itens também adivinha.
- TOP-03.3 O tempo começa junto com a vez, para quem ordena e para quem adivinha, e aparece em todos os aparelhos. Dá para enviar o palpite antes de a ordem ser enviada.
- TOP-03.4 A ordem é revelada quando todos enviaram ou quando o tempo acaba. Quem não enviou a tempo fica sem acerto. Se quem tem a vez ainda não enviou a ordem, a vez espera por ela, com um aviso na tela, e os palpites ainda valem. Se o tempo acabou com o host fora da sala, a revelação espera 5 segundos depois da volta dele, para os palpites guardados chegarem (RF-14.9). A revelação mostra a ordem, quem escreveu os itens, o que cada um acertou no próprio palpite e os pontos da vez.
- TOP-03.5 O host toca em **"Próxima vez"**. Cada vez é uma rodada do placar (RF-05.2, RF-05.10).

### TOP-04 — Pontos
- TOP-04.1 Quem adivinha ganha **1 ponto por posição certa**.
- TOP-04.2 Quem ordena pontua conforme a configuração: **"Cada acerto"** (padrão) dá 1 ponto por acerto de cada jogador, e **"Só se todos acertarem"** dá 1 ponto por posição que todos acertaram.

### TOP-05 — Fim, desfazer e saída de jogador
- TOP-05.1 O jogo acaba quando todos tiveram a sua vez. O host e os convidados veem a colocação final (RF-05.9). Os convidados voltam a "Aguardando o host" quando o host sai da tela.
- TOP-05.2 **"Encerrar"**, ícone no topo, termina antes, pelo placar ou sem vencedor (RF-05.11). **"Desfazer"**, ícone no topo da colocação final com confirmação (RF-11.3), reabre a partida; no meio da adivinhação, o tempo recomeça inteiro. As jogadas não têm desfazer.
- TOP-05.3 Quem sai da sessão fica no placar com os pontos que tinha (RF-01.7), e o grupo não espera mais por ele. Se era a vez dele, ela é pulada.

## Fluxo de telas

```
[Menu principal] ──► "Partida online", com a sala aberta ──► "Meu top 5": configurar tema, destinatário, tempo e pontos ──► "Começar Meu top 5"
   ──► [Escrever] 5 itens ──► [Vez] ordenar ou adivinhar ──► [Revelação] ──► "Próxima vez" ──► [Vez] seguinte
   ──► última vez ──► "Ver resultado" ──► [Colocação final] ──► "Jogar de novo" / "Voltar ao menu"
```

No host, a configuração segue o template T2, o jogo o T4 e a colocação final o T5 do [guia de interface](../../interface.md). O convidado vê só as próprias telas, pelo link da sala (RF-14.14).

## Regras confirmadas

- 2026-12-24 (Yuiti). O tempo começa no início da vez, e não quando a ordem é enviada (TOP-03.3). Ele é editável, com 2 minutos de padrão (TOP-01.3). A configuração pode mostrar para quem cada um escreve, por sorteio ou na ordem da sala (TOP-01.6).
- 2026-12-24 (Yuiti). O palpite enviado enquanto o host estava fora vale, mesmo que o tempo tenha acabado (TOP-03.4).

- 2026-12-13 (Yuiti). O nome é "Meu top 5". Cada jogador adivinha sozinho e em segredo. O ponto de quem tem a vez é configurável: 1 por acerto dos outros, ou só se todos acertarem.
- 2026-12-13 (Yuiti). O jogo existe só com a sala online aberta, e quem não tem aparelho usa o celular do host.

- 2026-12-23 (Yuiti). A ordem e o palpite são montados arrastando os itens, e não tocando neles (TOP-03.1).

## Itens em aberto

Propostas da implementação (2026-12-23), a validar com o Yuiti:

1. Escrever, ordenar e adivinhar ao mesmo tempo, cada um no próprio celular, com revelação quando todos enviam ou o tempo acaba.
2. Tema em texto livre com exemplos.
3. Sem a ordem no fim do tempo, a vez espera por ela em vez de ser pulada (TOP-03.4).
4. "Só se todos acertarem" conta por posição, e não a lista inteira (TOP-04.2).
