# Campainha

> Requisitos: RF-17, RF-19 · Fase e status: [registro de IDs](../README.md#registro-de-ids)

## RF-17 — Campainha offline

Na aba **Ferramentas** da sessão (RF-01.13) ou no atalho da partida (RF-10.1), duas pessoas disputam uma rodada no mesmo celular, sem conexão. A tela abre pronta para jogar. Com a sala online aberta, ela abre no celular de todos (RF-19.1).

- Duas áreas do mesmo tamanho, que juntas ocupam toda a tela abaixo do cabeçalho (ou da escolha de RF-19.1, com a sala aberta), identificam os jogadores 1 e 2 por número e cor. Em pé, uma fica acima da outra. Deitado, ficam lado a lado.
- Vale o primeiro toque recebido pelo aparelho, mesmo que o jogador ainda esteja com o dedo na tela. O vencedor ganha um troféu na tela e o outro lado fica cinza. Uma janela informa quem venceu (RF-17.2), com som e vibração quando disponíveis e ligados (RF-17.1).
- RF-17.1 **Som** e **Vibrar** ligam e desligam cada alerta, numa janela aberta pelo ícone **"Configurar campainha"** do cabeçalho. Começam ligados. A mudança vale a partir da próxima vitória e não toca nem vibra. Com os dois desligados, o resultado aparece só na tela. A escolha fica salva no aparelho, vale para todas as sessões e não muda o alerta do Timer (RF-04.3) nem o som da Campainha online (RF-19.7).
- RF-17.2 **Resultado:** a janela diz quem venceu e oferece **Jogar novamente**, que libera as duas áreas, e **Sair**, que descarta o resultado e volta para a tela de onde a pessoa veio (Ferramentas ou partida). Tocar fora não faz nada, e o voltar do Android equivale a "Sair". A janela ignora toques por um instante depois de abrir, para o toque atrasado de quem perdeu não acionar um botão.

## RF-19 — Campainha online

Com a [sala online](modo-online.md) aberta, cada jogador aperta no próprio aparelho e quem apertar primeiro vence a rodada.

- RF-19.1 **Abrir:** é o mesmo botão **"Campainha"** da offline, na aba Ferramentas ou no atalho da partida. Com a sala da sessão aberta, a tela já abre em **"Cada um no seu celular"** (template T2, ação "Zerar"), e a opção **"Só neste celular"**, no topo, troca para a campainha de duas pessoas (RF-17). A escolha não fica salva. Os aparelhos dos convidados acompanham: mostram a campainha enquanto o host está em "Cada um no seu celular" e voltam para a espera quando ele troca ou sai. Se a sala fechar, a tela passa para a campainha de duas pessoas.
- RF-19.2 **Apertar:** o host e cada convidado têm um botão grande, que vale ao encostar o dedo. Todos veem quem venceu e, abaixo, a ordem de quem apertou depois. Cada pessoa entra uma vez por rodada. Quem não tem aparelho na sala fica de fora.
- RF-19.3 **Ordem justa:** vale a ordem de chegada na sala, na nuvem. O toque do host também vai até ela e volta, para ele não ganhar por estar no aparelho que conduz o jogo. A tela avisa que, com internet mais lenta, o toque pode chegar depois mesmo tendo sido antes.
- RF-19.4 **Zerar:** só o host libera a próxima rodada. Um toque da rodada anterior que chega atrasado não conta, nem o dedo que ficou no botão.
- RF-19.5 **Um jogo online por vez:** com Impostor, Quem sou eu?, Adivinhe a frase, Meu top 5, Stop, Palavra proibida, Mímica ou Funções secretas em andamento na sala, a campainha fica só no celular do host: "Cada um no seu celular" aparece desabilitado, com o nome do jogo.
- RF-19.6 A rodada vive só na tela do host e nada fica salvo. Quem recarrega ou perde a conexão volta com o mesmo lugar na ordem. Se o host recarregar ou sair, começa uma rodada vazia.
- RF-19.7 **Som e vibração:** quando sai o vencedor da rodada, os aparelhos da campainha vibram e, com o som ligado, também tocam. O ícone **"Configurar campainha"** do cabeçalho, no host e em cada convidado, abre uma janela com **Som**, que começa desligado, e **Vibrar**, que começa ligado. Cada aparelho decide por si, e a escolha não passa pela sala. No host, a escolha fica salva: o som é só da Campainha online, e a vibração é a mesma da offline (RF-17.1). No convidado, vale enquanto a página estiver aberta. Mudar uma opção não toca nem vibra, e quem entra ou recarrega com a rodada já vencida não ouve o alerta. O navegador pode bloquear o som até a pessoa tocar na página, e a vibração segue RF-15.6.

## Regras confirmadas

- 2026-12-13 (Yuiti): a disputa offline usa exatamente duas áreas no mesmo aparelho.
- 2026-12-13 (Yuiti): na versão online, cada jogador usa o próprio celular, quem apertar primeiro vence a rodada e todos veem o mesmo vencedor (RF-19).
- 2026-12-15 (Yuiti): a Campainha pode ser habilitada como atalho de uma partida com placar (RF-10.1).
- 2026-12-23 (Yuiti): o som e a vibração têm uma opção para cada um (RF-17.1).
- 2026-12-23 (Yuiti): as configurações ficam numa janela aberta por ícone no cabeçalho, o resultado aparece numa janela com "Jogar novamente" e "Sair", e os botões ocupam a tela toda, com o mesmo tamanho (RF-17.1, RF-17.2).
- 2026-12-25 (Yuiti): a Campainha online começa com o som desligado (RF-19.7).
- 2026-12-25 (Yuiti): a Campainha é um botão só. Com a sala aberta, abre no celular de todos, e dentro dela dá para trocar para "Só neste celular" (RF-19.1).
