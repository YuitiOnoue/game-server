# Modo online

> Requisitos: RF-14 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Modo opcional em que cada jogador usa o próprio aparelho para ver os segredos e votar. O celular de quem conduz a sessão (o **host**) continua rodando o jogo. Os outros entram pelo navegador, e uma sala na nuvem só repassa as mensagens.

## RF-14 — Modo online
- RF-14.1 O modo online é **opcional** e precisa de internet em todos os aparelhos. O passa e repassa continua sendo o padrão e funciona offline (RNF-01).
- RF-14.2 **Abrir a sala:** o menu da sessão tem **"Sala online"**. O host abre a sala e o app mostra um **código curto** e um **QR code** com o link de entrada.
- RF-14.3 **Entrar pelo navegador:** os convidados abrem o link (QR code, ou o endereço e o código), sem instalar o app e sem criar conta. A página é a versão web do próprio app.
- RF-14.4 **Escolher quem é:** ao entrar, o convidado escolhe o próprio nome na lista de jogadores da sessão. Só aparecem os nomes que ainda não estão ligados a outro aparelho. O host pode desligar um aparelho de um jogador.
- RF-14.5 **Modo misto:** o jogador sem aparelho conectado continua usando o celular do host no passa e repassa, como hoje.
- RF-14.6 **Lobby:** o host vê quem está conectado e quem caiu, ao lado do nome de cada jogador.
- RF-14.7 **O host manda no jogo:** o estado e as regras ficam no celular do host, com a mesma lógica do modo standalone. A sala na nuvem só repassa mensagens e não guarda o jogo.
- RF-14.8 **Cada um recebe só o que é seu:** um segredo (palavra, papel, voto) só é enviado ao aparelho do próprio jogador.
- RF-14.9 **Queda de conexão:** o convidado que recarrega a página ou perde a rede volta como o mesmo jogador, na tela em que estava. Se o host cair, os convidados veem "Aguardando o host". O jogo fica salvo no host (RF-01.6) e continua quando ele voltar.
- RF-14.10 **Fechar a sala:** o host fecha a sala a qualquer momento, e os convidados veem "Sala encerrada". Uma sala sem o host conectado por muito tempo fecha sozinha.
- RF-14.11 **Privacidade:** nada do jogo fica na nuvem depois que a sala fecha. Sem conta e sem coleta de dados (RNF-05).
- RF-14.12 **Jogos com suporte:** cada jogo diz o que acontece no aparelho de cada um. O primeiro é o Impostor ([IMP-10](../jogos/impostor.md#imp-10--modo-online)). Os jogos e utilitários sem suporte ao modo online seguem só no celular do host.

## Regras confirmadas

Decisões de Yuiti (2026-12-05):
- O modo online é uma opção que exige internet; o passa e repassa offline continua sendo o padrão.
- Os jogadores costumam estar no mesmo lugar, mas o modo não deve impedir jogar à distância (ex.: por chamada de vídeo).
- Os convidados entram **pelo navegador**, sem instalar o app.
- A sala fica na nuvem, e não num servidor dentro do celular do host: uma página servida pela rede local esbarraria em restrições do sistema operacional e não funcionaria à distância.

## Itens em aberto

1. **Provedor da sala.** Recomendado: Cloudflare Worker com Durable Object, uma sala por código (ver [geral.md §6](../geral.md#6-stack-recomendada)). Falta confirmar.
2. **Endereço da página dos convidados.** Onde publicar a versão web do app e se haverá um domínio próprio.
3. **Telas compartilhadas.** Se os convidados também veem o timer, a vez e o placar, ou só os segredos e a votação.
