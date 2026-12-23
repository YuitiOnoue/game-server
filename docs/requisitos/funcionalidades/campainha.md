# Campainha

> Requisitos: RF-17 · Fase e status: [registro de IDs](../README.md#registro-de-ids)

## RF-17 — Campainha offline

Na aba **Ferramentas** da sessão (RF-01.13) ou no atalho da partida (RF-10.1), duas pessoas disputam uma rodada no mesmo celular, sem conexão. A tela abre pronta para jogar.

- Duas áreas do mesmo tamanho, que juntas ocupam toda a tela abaixo do cabeçalho, identificam os jogadores 1 e 2 por número e cor. Em pé, uma fica acima da outra. Deitado, ficam lado a lado.
- Vale o primeiro toque recebido pelo aparelho, mesmo que o jogador ainda esteja com o dedo na tela. O vencedor ganha um troféu na tela e o outro lado fica cinza. Uma janela informa quem venceu (RF-17.2), com som e vibração quando disponíveis e ligados (RF-17.1).
- RF-17.1 **Som** e **Vibrar** ligam e desligam cada alerta, numa janela aberta pelo ícone **"Configurar campainha"** do cabeçalho. Começam ligados. A mudança vale a partir da próxima vitória e não toca nem vibra. Com os dois desligados, o resultado aparece só na tela. A escolha fica salva no aparelho, vale para todas as sessões e não muda o alerta do Timer (RF-04.3).
- RF-17.2 **Resultado:** a janela diz quem venceu e oferece **Jogar novamente**, que libera as duas áreas, e **Sair**, que descarta o resultado e volta para a tela de onde a pessoa veio (Ferramentas ou partida). Tocar fora não faz nada, e o voltar do Android equivale a "Sair". A janela ignora toques por um instante depois de abrir, para o toque atrasado de quem perdeu não acionar um botão.

## Regras confirmadas

- 2026-12-13 (Yuiti): a disputa offline usa exatamente duas áreas no mesmo aparelho.
- 2026-12-15 (Yuiti): a Campainha pode ser habilitada como atalho de uma partida com placar (RF-10.1).
- 2026-12-23 (Yuiti): o som e a vibração têm uma opção para cada um (RF-17.1).
- 2026-12-23 (Yuiti): as configurações ficam numa janela aberta por ícone no cabeçalho, o resultado aparece numa janela com "Jogar novamente" e "Sair", e os botões ocupam a tela toda, com o mesmo tamanho (RF-17.1, RF-17.2).
