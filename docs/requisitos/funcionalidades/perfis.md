# Perfis de jogador

> Requisitos: RF-18 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Reconhece a mesma pessoa em várias sessões, para não digitar os nomes de novo a cada encontro e para somar as partidas e vitórias dela.

## RF-18 — Perfis de jogador
- RF-18.1 O perfil é só um **nome salvo neste aparelho**, que vale para todas as sessões. Não tem conta, senha nem foto (RNF-05).
- RF-18.2 **Ligação automática pelo nome:** quem entra numa sessão (nova sessão, tela Jogadores ou sala online) é ligado ao perfil de mesmo nome, sem diferenciar maiúsculas e acentos. Se não existe, o perfil é criado.
  - Dois jogadores da mesma sessão nunca dividem um perfil. Quem sai da sessão continua ligado ao dele.
  - **Trocar o nome** de um jogador na sessão liga ao perfil do nome novo. Se o perfil nasceu nessa sessão e não é usado em outra, a troca é uma correção: o perfil muda de nome junto, sem deixar o nome errado na lista. Um perfil renomeado na tela Perfis continua ligado, a não ser que o nome novo seja o de outro perfil.
  - Os jogadores que já estavam nas sessões, e os de uma cópia de segurança anterior aos perfis (RF-15.9), ganham o perfil pela mesma regra.
- RF-18.3 **Adicionar com um toque:** "Nova sessão" e "Jogadores" mostram, abaixo do campo do nome, até 10 perfis que ainda não estão na lista, quem jogou há menos tempo primeiro, pela data em que a sessão foi aberta. No empate, vem antes quem jogou em mais sessões. Digitar no campo filtra os perfis. Numa partida em andamento, valem o time e os pontos escolhidos na tela (RF-01.7).
- RF-18.4 **Tela Perfis:** abre pelo botão "Perfis" da aba Sessão, logo abaixo de "Jogadores" (RF-01.13), e segue o template T6. Cada linha mostra o nome e em quantas sessões a pessoa jogou.
- RF-18.5 **Editar perfil** (template T3): muda o nome, que não se repete entre os perfis, ou exclui o perfil. As sessões e as partidas não mudam em nenhum dos dois casos. Excluir uma sessão arquivada também não apaga perfis.
- RF-18.6 **Estatísticas por jogador:** partidas, vitórias e empates de cada perfil, somando todas as sessões salvas, abertas ou arquivadas. A lista de perfis mostra o total, e o perfil mostra também cada jogo, do mais jogado para o menos.
  - Contam as partidas de placar, o Impostor, a Fodinha, o Quem sou eu? (QSE-05.4) e os resultados de jogo fora do app (RF-09.1). Adivinhe a frase não conta, porque não tem vencedor (RF-09.5). O nome do jogo é comparado como no ranking (RF-02.3.2).
  - Vitória de time, ou do lado no Impostor, vale para cada jogador dele. Empate na frente conta como empate, não como vitória. O mestre do Impostor não joga, então a partida não conta para ele.
  - Não contam: partida em andamento, encerrada sem vencedor no meio (RF-05.11) ou com uma pessoa só.
  - Tudo é calculado das partidas salvas: excluir uma sessão arquivada tira as partidas dela da conta, e excluir o perfil apaga as estatísticas dele, mesmo que o nome volte depois. A confirmação avisa.
- RF-18.7 **Juntar perfis:** "Juntar com outro perfil", no perfil aberto, abre a lista dos outros (template T6). O perfil aberto fica com o nome dele e recebe as sessões e partidas do escolhido, que sai da lista. A confirmação avisa que não dá para desfazer.
  - Os nomes nas sessões já criadas não mudam.
  - Não junta perfis que têm jogadores numa mesma sessão, mesmo que um já tenha saído dela: eles aparecem apagados, com o motivo.
  - O nome que saiu não vira apelido: digitá-lo de novo numa sessão cria outro perfil (RF-18.2).

## Regras confirmadas

- *(2026-12-24)* As sugestões de nomes param em 10 e começam pelos mais recentes, não por quem jogou mais (RF-18.3).
- *(2026-12-24)* Juntar perfis não guarda apelido e fica bloqueado para quem esteve na mesma sessão, mesmo quando é a mesma pessoa que saiu e voltou com outro nome (RF-18.7).
- Os perfis abrem pela aba Sessão, e não pela aba Ferramentas (RF-18.4) *(decidido em 2026-12-23)*.

Decisões da implementação (2026-12-23), a validar com o Yuiti:
- O perfil nasce sozinho pelo nome, sem um cadastro à parte (RF-18.2).
- As estatísticas juntam todos os jogos, sem pontos nem porcentagem, e partida de uma pessoa só não conta (RF-18.6).

## Itens em aberto

Nenhum no momento.
