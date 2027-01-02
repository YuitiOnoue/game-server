# Adivinhe a frase

> Prefixo: FRA · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Reaproveita a [sala online](../funcionalidades/modo-online.md) (RF-14) e o visual do [timer](../funcionalidades/timer.md) (RF-04).

O grupo escreve e vota numa frase para o jogador da vez adivinhar com dicas faladas. O jogo é individual e sem placar.

## FRA-01 — Começar ou continuar

- FRA-01.1 O jogo fica na **Partida online** (RF-10.14) e só começa com a sala da sessão aberta.
- FRA-01.2 São necessários pelo menos três jogadores, todos conectados, incluindo o host. A vez segue a ordem dos jogadores na sessão. Quem entra depois só joga na próxima partida.
- FRA-01.3 A partida é salva no host a cada jogada. Se o host recarregar ou um convidado cair, a mesma sala recupera a vez e a fase que estiverem em andamento (RF-14.9). Se um jogador cair ou sair da sala, a escrita e a votação esperam ele voltar com o mesmo nome. Se ele não voltar, o host encerra pelo ícone **Encerrar**, no topo.
- FRA-01.4 **Um jogo online por vez:** com Adivinhe a frase, um Impostor online, o [Meu top 5](meu-top-5.md), um [Stop](stop.md) online, uma [Palavra proibida](palavra-proibida.md) online, uma [Mímica](mimica.md), uma [Ordem Secreta](ordem-secreta.md) online ou [Quem é mais provável?](quem-e-mais-provavel.md) em andamento, a Partida online não começa outro jogo e oferece continuar o que está na sala. Um jogo começado pela Partida offline não conta (RF-14.16). Assim cada convidado vê só um jogo.

## FRA-02 — Escrever e votar

- FRA-02.1 Todos, exceto o jogador da vez, escrevem uma frase curta que tenha a cara dele. O jogador da vez aguarda. O nome dele aparece com a cor de identificação (RF-01.15) em todos os aparelhos.
- FRA-02.2 Depois que todos enviam, eles veem as frases em ordem sorteada, sem o nome dos autores. Cada um vota em uma frase que não escreveu. A mais votada vence. Em caso de empate, o app sorteia entre as empatadas.
- FRA-02.3 O host confere a identidade e a fase de cada ação (RF-14.13). Ele também segue as regras de escrita, voto e acesso à frase quando joga (RF-14.8, RF-14.14).

## FRA-03 — Adivinhar

- FRA-03.1 A frase aparece em todos os aparelhos, exceto no do jogador da vez. Ele recebe **"Sua vez, <nome>! Ouça as dicas"**. O cronômetro conta para cima e aparece em todos os aparelhos.
- FRA-03.2 Só o jogador da vez tem o botão **Desistir**. Os outros têm só o **Acertou**, e qualquer um deles pode tocar. O **Acertou** pede confirmação (**"<nome> acertou?"**), e o cronômetro segue até alguém confirmar. Com o acerto confirmado ou a desistência, o cronômetro para e a frase é revelada para todos. Se a resposta esperou o host voltar (RF-14.9), a espera não conta no tempo. Após cinco segundos de revelação, o jogo avança de vez ou chega ao fim da rodada.

## FRA-04 — Rodadas

- FRA-04.1 Quando todos jogam uma vez, o host escolhe **Usar as outras frases** ou **Escrever frases novas**.
- FRA-04.2 Ao reaproveitar, as frases que sobraram voltam à votação na vez daquele jogador. Se sobrou uma, ela é usada direto. Se não sobrou nenhuma, o grupo escreve de novo. Ao pedir frases novas, as sobras da rodada anterior são descartadas.

## FRA-05 — Pérolas da partida

- FRA-05.1 Ao encerrar, a tela **"Pérolas da partida"** aparece no host e em todos os convidados. Ela lista cada frase que saiu, na ordem das vezes, com o jogador da vez, quem escreveu, os votos e o tempo até acertar. A vez que terminou em **Desistir** aparece como **"Não acertou"**. A frase usada direto, por ser a única que sobrou (FRA-04.2), aparece como **"Sem votação"**. As frases que não venceram a votação não aparecem, nem a da vez interrompida pelo **Encerrar**. Os convidados voltam a **Aguardando o host** quando o host sai da tela. Numa partida longa demais para uma mensagem da sala, o convidado vê as últimas frases e um aviso de que as primeiras estão no celular do host.
- FRA-05.2 No topo ficam o **acerto mais rápido** e o **mais demorado**. Com um acerto só, aparece apenas o mais rápido. Sem nenhum, a tela avisa que ninguém acertou.
- FRA-05.3 A partida fica salva no histórico de partidas (RF-09.5), com a mesma tela, no celular do host. Se nenhuma frase foi revelada, não há pérolas nem registro no histórico, e **Encerrar** volta direto ao menu.
- FRA-05.4 **"Compartilhar imagem"**, abaixo dos destaques, manda as pérolas como imagem, no host, nos convidados e pelo histórico. A imagem traz os destaques e até **5 frases**, das mais votadas para as menos, com quem escreveu, para quem, o tempo e os votos; o que fica de fora vira "e mais N frases". Numa partida longa demais para uma mensagem da sala, a imagem do convidado traz as mesmas frases da do host. Com frases longas entram menos, para a imagem não passar de 2000 pixels de altura. Ela é criada no próprio aparelho e só sai dele quando a pessoa compartilha (RF-14.11). Navegador que não compartilha imagens mostra **"Baixar imagem"**; se a imagem não puder ser criada, o botão vira **"Compartilhar texto"**.

## Fluxo de telas

No host, **Partida online → Adivinhe a frase → Começar Adivinhe a frase** abre o jogo (template T4 do [guia de interface](../../interface.md)). Os convidados acompanham pelo link da sala. Voltar à sessão preserva a partida, que pode ser retomada pela Partida online enquanto a sala estiver aberta. **Encerrar** leva a **Pérolas da partida** (template T5), e **Voltar ao menu** volta ao menu da sessão. Pelo histórico, a mesma tela abre só para consulta (template T6).

## Regras confirmadas

- 2026-12-15 (Yuiti). Jogo apenas online, com ao menos três jogadores conectados. As frases são livres e o grupo dá as dicas em voz alta. A vez tem cronômetro crescente, votação sem voto na própria frase, desempate por sorteio e opção de desistir.
- 2026-12-15 (Yuiti). Ao encerrar, todos veem as Pérolas da partida, com o acerto mais rápido e o mais demorado no topo. A partida vai para o histórico, e as frases que perderam a votação não aparecem (FRA-05).
- 2026-12-21 (Yuiti). Quem sai da sala no meio da partida trava a escrita e a votação até voltar, e o host pode encerrar (FRA-01.3).
- 2026-12-24 (Yuiti). **Desistir** aparece só para o jogador que está tentando adivinhar (FRA-03.2).
- 2026-12-24 (Yuiti). As pérolas são compartilhadas como imagem pronta, no desenho da prévia aprovada por ele. No futuro, a mesma moldura pode servir para os resultados de outros jogos online (FRA-05.4).
- 2026-12-25 (Yuiti). Marcar que o jogador da vez acertou pede confirmação (FRA-03.2).
