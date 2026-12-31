# Divisão de times

> Requisitos: RF-02 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Sorteio de times nos modos aleatório e ranqueado, com restrições de formação. Times montados à mão saem de fixar todos os jogadores.

## RF-02 — Divisão de times
- RF-02.1 Modo **aleatório**.
- RF-02.2 **Times escolhidos à mão:** não há um modo à parte. Com **todos os jogadores fixos** (RF-02.5), não há sorteio: o botão vira **"Confirmar times"** e os times saem como foram fixados, de qualquer tamanho, desde que nenhum fique vazio. Times de tamanhos diferentes passam pelo aviso de divisão desigual (RF-02.7).
- RF-02.3 Modo **ranqueado**: equilibra os times com base nos resultados das partidas anteriores **da mesma sessão** (partidas do app, Quem sou eu? (QSE-05.4) e resultados de jogo fora do app, RF-02.10). O Impostor não entra.
  - RF-02.3.1 **Critério de força configurável por preset**, combinando: número de vitórias, pontos acumulados e posição final em cada partida.
    - Em cada partida, o jogador ganha uma nota de 0 a 100 em cada critério: **vitória** (venceu 100, empatou 50, perdeu 0), **posição** (1º lugar 100 até o último 0, empatados dividem a posição) e **pontos** (100 para o melhor placar e 0 para o pior, proporcional entre eles; invertido quando a menor pontuação vence). Em partida por time vale a nota do time. Resultado fora do app só tem vencedor, então as três notas seguem a vitória.
    - A **força** do jogador naquele jogo é a média, entre as partidas dele, da média ponderada das três notas. Pesos padrão: **vitórias 2, posição 1, pontos 1**. O preset com o nome do jogo pode mudar cada peso de 0 a 3 (RF-10.2).
    - Jogador **sem histórico** naquele jogo (ex.: entrou no meio da sessão) recebe a força média do grupo.
    - **Freio para pouco histórico:** a força conta como se o jogador tivesse mais **2 partidas na média do grupo**, para uma partida só não levar ninguém a 0 ou 100. O freio não vale para "Níveis da lista" (RF-02.3.5).
  - RF-02.3.2 O ranking é **separado por jogo** dentro da sessão (o resultado do Truco não influencia os times do Imagem & Ação). O jogo é o **nome do jogo** da partida (campo em "Nova partida", vem do preset) ou do resultado fora do app, sem diferenciar maiúsculas e acentos. Partida do app sem nome conta como "Partida sem nome".
  - RF-02.3.3 Sem histórico (nenhuma partida encerrada na sessão) e sem lista de personagens com níveis (RF-02.3.5), o modo ranqueado fica **indisponível** e o seletor de modo não aparece: o sorteio é aleatório, com um aviso de quando o ranqueado aparece.
  - RF-02.3.4 Na tela de sorteio, o modo **"Ranqueado"** pede o jogo (só aparecem jogos com histórico na sessão) e mostra a força de cada jogador. O app compara as divisões que respeitam as restrições (RF-02.5) pela **diferença** entre a força média do time mais forte e a do mais fraco. Entre divisões com a mesma diferença, só concorre a de menor soma das diferenças entre todos os pares de times.
    - **Busca completa** quando há poucas divisões possíveis (até 20 mil, o que cobre qualquer divisão de até 11 jogadores); acima disso, compara uma amostra de 300 divisões aleatórias.
    - **Varia entre as quase iguais:** sorteia uma entre as divisões até **3 pontos** de força (escala 0 a 100) da melhor, depois do desempate acima. A margem é fixa, sem configuração.
    - **Não repete o último sorteio** da sessão (RF-02.9): a mesma divisão só sai de novo se não houver outra dentro da margem.
    - Times sem jogador fixo podem trocar de número entre um sorteio e outro.
    - O resultado mostra a força média de cada time e a diferença entre eles (ex.: "Diferença: 2 pontos").
  - RF-02.3.5 **Ranqueado por níveis:** uma lista de personagens ([personagens.md](personagens.md), RF-16.2) pode dar a cada jogador um **nível de 1 a 10**. Com alguma lista assim, o modo Ranqueado oferece **"Força: Resultados da sessão"** ou **"Níveis da lista"** (só o que existir). Pelos níveis, a força é nível × 10, ignorando os resultados da sessão, sem o freio para pouco histórico; quem não tem nível recebe a média do grupo. A busca, a margem e o "não repete o último sorteio" (RF-02.3.4) valem igual. A tela mostra o nível de cada jogador e o resultado leva o nome da lista no lugar do jogo.
- RF-02.4 Configurar o número de times (**2 ou mais**) ou o número de jogadores por time.
- RF-02.5 **Restrições de formação**, que valem para os modos aleatório e ranqueado:
  - **Fixar jogador em um time** ("sentado"): ele não entra no sorteio. Os demais são marcados como aleatórios. A lista começa **recolhida**, com "Todos entram no sorteio." e o botão **"Fixar jogador"**, que abre, para cada jogador, o botão **"Sorteio"** separado dos times (T1, T2…). Com algum jogador fixo, a lista já aparece aberta; **"Soltar todos"** volta todos para o sorteio e recolhe a lista.
  - **Sempre juntos:** dois ou mais jogadores ficam no mesmo time (ex.: casal).
  - **Sempre separados:** dois ou mais jogadores ficam em times opostos (ex.: rivalidade).
  - Se as restrições forem impossíveis de cumprir (ex.: 3 "sempre separados" em 2 times), o app avisa e não sorteia.
  - As restrições **ficam salvas na sessão** e vêm preenchidas no próximo sorteio. Elas só podem ser configuradas **na tela de sorteio**. As opções do sorteio são gravadas só quando mudam: abrir a tela não grava nada.
- RF-02.6 Cada time precisa ter **pelo menos 1 jogador**. O app **não exibe** quantidades de times maiores que o número de jogadores, e "Sortear times" fica desabilitado no menu quando a sessão tem menos de 2 jogadores (RF-10.13).
- RF-02.7 **Divisão desigual:** se os times saem com tamanhos diferentes (ex.: 7 em 2 times, 4×3), o app **avisa antes de mostrar os times** e o usuário confirma ou ajusta a configuração.
- RF-02.8 **Nomes de times fixos** ("Time 1", "Time 2", …). Renomear e escolher cores ficam para o futuro.
  - As listas de jogadores no sorteio e no resultado usam as cores de identificação da sessão (RF-01.15).
- RF-02.9 O **último sorteio** fica salvo na sessão e é **exibido no menu principal**, no lugar da lista de jogadores: um time ao lado do outro, dois por linha. Quem está na sessão mas ficou fora do sorteio aparece em "Sem time".
- RF-02.10 **Resultado de jogo fora do app:** para jogos que acontecem fora do app (sem partida, placar ou turnos), o usuário registra quem venceu direto no menu principal.
  - No card do último sorteio (RF-02.9), um botão **"Informar resultado"** mostra uma opção por time ("Time 1 venceu", "Time 2 venceu"…) e **"Empate"**.
  - Guarda **só o vencedor** (ou empate geral), mesmo com 3 ou mais times. Posições (1º, 2º, 3º) e empate entre só alguns times ficam para o futuro *(decidido em 2026-12-04)*.
  - O nome do jogo é **opcional**. Se ficar vazio, o resultado aparece como "Jogo fora do app".
  - Cada partida com os mesmos times tem seu próprio resultado. O card mostra o mais recente e permite **Informar novo resultado**. Até o próximo sorteio, **Desfazer resultado** remove só o último registro e volta a mostrar o anterior, se houver.
  - Logo após registrar o resultado, o app mostra o atalho **"Sortear novos times?"**. Ele abre a tela de sorteio com a configuração e as restrições salvas (RF-02.5).
  - O resultado entra no **resumo da sessão** (RF-01.8) como uma partida, com a vitória contada para cada jogador do time vencedor. Ele também alimenta o **modo ranqueado** (RF-02.3), agrupado pelo nome do jogo.
  - Não é possível registrar resultado enquanto houver alguma partida de placar em andamento na sessão: nesse caso, o vencedor sai do placar da partida (RF-05.7).
- RF-02.11 **Times no modo online:** com a [sala online](modo-online.md) aberta, enquanto o host está na tela dos times sorteados, cada convidado vê "Você está no Time 1" e, embaixo, todos os times. Fora dela, a espera do convidado (RF-14.14) mostra o **"Último sorteio"**, como o menu do host (RF-02.9), com o time dele em destaque, até começar um jogo na sala. Quem entra ou recarrega depois também vê. Só o host sorteia.

## Regras confirmadas

- 2026-12-25 (Yuiti): os times sorteados também aparecem na espera do convidado (RF-02.11).
- 2026-12-25 (Yuiti, #394 e #397): os convidados veem o sorteio de times no próprio aparelho (RF-02.11).

Decisões do sorteio ranqueado (2026-12-15, Yuiti): busca completa quando há poucas divisões, sorteio entre as divisões até 3 pontos da melhor (margem fixa), não repetir o último sorteio, freio de 2 partidas na média do grupo só para os resultados da sessão, desempate pela soma das diferenças entre pares e diferença entre os times no resultado (RF-02.3.1, RF-02.3.4, RF-02.3.5).

Decisão de 2026-12-13 (Yuiti): o mesmo sorteio pode valer para várias partidas. Desfazer remove apenas o resultado mais recente (RF-02.10).

Decisão de 2026-12-10 (Yuiti): sai o modo Manual, porque fixar jogador cobre o mesmo uso (fixando todos, RF-02.2), e "Fixar jogador" fica recolhido por padrão (RF-02.5).

- A tela de resultado do sorteio **exibe os times** e oferece **apenas "Voltar ao menu principal"**. Não há botão de ressortear nela: para sortear de novo, o usuário volta ao menu e entra em "Sortear times" (ou usa o atalho do RF-02.10).

Decisões da implementação do RF-02.10 (2026-12-05), a validar:
- Só aparecem como opção os times que ainda têm jogadores (um time esvaziado por remoções não pode vencer).
- **Empate** conta como empate para cada jogador do sorteio no resumo da sessão.
- O resultado guarda os times do momento do registro: quem sai da sessão depois continua aparecendo no resumo.
- No resumo, o resultado aparece como "Nome do jogo: Time 2 venceu", na ordem em que foi registrado entre as partidas.

Decisão de 2026-12-09 (Yuiti): o ranqueado também funciona por nível de 1 a 10 informado na lista de personagens, num modo que ignora os resultados da sessão (RF-02.3.5).

Decisões do modo ranqueado (2026-12-05, Yuiti): notas e pesos padrão (RF-02.3.1), força média para quem não tem histórico, nome do jogo em "Nova partida" e Impostor fora do ranking (RF-02.3.2), escolha do jogo e força média dos times na tela de sorteio (RF-02.3.4).
