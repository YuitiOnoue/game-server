# Dados e sorteios

> Requisitos: RF-06 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Dados virtuais, cara ou coroa, dados personalizados, roleta e sorteio de quem começa.

## RF-06 — Sorteios e aleatoriedade
- RF-06.1 Sorteio de quem começa: atendido pelo dado "Jogadores" (RF-06.2), pela ordem "Sortear" em "Nova partida" (RF-03.4) e pelo [Dedos na tela](dedos-na-tela.md) (RF-13), sem tela própria.
- RF-06.2 Dados virtuais, com a quantidade de dados por rolagem configurável:
  - dados padrão: **d4, d6, d8, d10, d12, d20 e d100**;
  - dados **"Número"** e **"Letra"** (ver RF-06.13 e RF-06.14);
  - **dados personalizados** (ver RF-06.12);
  - dado **"Jogadores"**: as faces são os jogadores atuais da sessão, para sortear um jogador. Aparece só com 2 ou mais jogadores, como primeira opção da lista, acompanha quem entra e sai, não entra na soma, e com quantidade maior que 1 o mesmo jogador pode sair de novo. O nome "Jogadores" fica reservado.
- RF-06.3 **Roleta**, item próprio no menu da sessão:
  - as opções são os **jogadores** da sessão (com 2 ou mais, acompanhando quem entra e sai), as **letras de A a Z** (RF-06.14) ou uma **lista** criada pelo usuário;
  - as listas ficam **salvas na sessão**, como os dados personalizados, e podem ser criadas, editadas e excluídas (de 2 a 30 opções, sem repetir; os nomes "Jogadores" e "Letras" são reservados);
  - "Girar", fixo no rodapé da tela, faz o disco girar por alguns segundos e mostra a opção sorteada; "Nova lista" e "Editar lista" ficam no corpo da tela;
  - cada giro entra no **histórico da roleta** (RF-06.11) como "Roleta (lista): opção".
  - Na roleta de jogadores, a cor acompanha a pessoa na fatia e no resultado, inclusive sem reposição (RF-01.15). O dado de jogadores também mostra essa cor ao lado de cada nome sorteado.
- RF-06.4 Sorteio **com ou sem reposição**, na caixa "Retirar da roleta a opção sorteada" da roleta (e nos presets, quando existirem, RF-10). Sem reposição, a opção sorteada sai da roleta até tocar em "Reiniciar roleta"; a tela mostra quantas opções restam.
- RF-06.5 A tela de resultado exibe **apenas a jogada atual**, menos com a sala online aberta (RF-06.15). As jogadas anteriores ficam no **histórico de dados** da sessão (RF-06.11).
- RF-06.6 Animação e som nos sorteios **não são requisito**. Basta exibir o resultado com clareza.
- RF-06.7 **Cara ou coroa.**
- RF-06.8 **Dados personalizados ficam salvos apenas na sessão** em que foram criados.
- RF-06.9 **Tela única de dados e moeda:**
  - lista todas as opções nesta ordem: dado "Jogadores" (quando existe, RF-06.2), moeda, d4, d6, d8, d10, d12, d20, d100, "Número", "Letra" e os dados personalizados da sessão;
  - cada opção tem controles **+ / −** para definir a quantidade;
  - é possível **combinar tipos diferentes** na mesma jogada (ex.: 1×d20 + 2×d6 + 1 moeda);
  - um botão **"Jogar"** rola tudo o que foi selecionado de uma vez;
  - um botão **"Adicionar dado personalizado"** cria um novo dado ali mesmo (RF-06.12);
  - ao voltar do resultado, **as quantidades escolhidas continuam selecionadas**. A seleção e o intervalo do "Número" são gravados só quando mudam: abrir a tela não grava nada.
- RF-06.10 **Tela de resultado da jogada:**
  - mostra **cada valor individualmente** (ex.: "Moeda: Cara · d6: 3, 5 · d20: 14");
  - mostra a **soma total** dos valores numéricos (dados padrão e faces numéricas de dados personalizados). Moeda e faces de texto não entram na soma;
  - quando um tipo tem **mais de um valor** na jogada: mostra a **soma daquele tipo** (ex.: "Soma do d6: 14"); na moeda e nos dados com faces de texto, mostra a **contagem de cada face** (ex.: "Cara: 2 · Coroa: 1"); e **circula o maior valor em verde e o menor em vermelho** (todos os empatados; sem destaque quando todos os valores são iguais);
  - tem botão **"Rolar de novo"**, que rola de novo a mesma seleção, grava a nova jogada no histórico e mostra só o novo resultado (com a indicação "2ª rolagem", "3ª rolagem"…);
  - a seta do topo volta para a tela de dados.
- RF-06.11 **Históricos da sessão, separados por ferramenta**, da jogada mais recente para a mais antiga. Só se abrem pelo ícone de histórico no canto superior direito de cada tela (não há botão no menu da sessão):
  - na tela de dados, **"Histórico de dados"** mostra só as jogadas de dados, inclusive "Rolar de novo" e os dados "Jogadores", "Número" e "Letra";
  - na roleta, **"Histórico da roleta"** mostra todos os giros, de qualquer fonte, com a fonte na linha (ex.: "Roleta (Letras): K");
  - a origem de cada jogada fica gravada com ela, e não só no rótulo, porque um dado personalizado pode ter um nome que começa com "Roleta (". Jogadas gravadas antes dessa separação contam como roleta quando têm um único valor, não somável, com rótulo "Roleta (…)".
- RF-06.12 **Dados personalizados:**
  - criados pela opção **"Adicionar dado personalizado"** na tela de dados;
  - o usuário informa a **quantidade de faces** e **escreve o valor de cada face**;
  - o dado recebe um **nome** e passa a aparecer **junto com os dados padrão**, com seus controles + / −;
  - é possível criar **vários** dados personalizados na mesma sessão;
  - podem ser **editados e excluídos**;
  - as faces são **apenas texto livre** (sem cores ou imagens);
  - faces **numéricas entram na soma** (RF-06.10). Faces de texto não entram.
  - os nomes dos dados padrão, "Jogadores", "Número" e "Letra" são reservados.
- RF-06.13 **Dado "Número"** (sortear um número de x a y), na tela de dados:
  - campos **"De"** e **"Até"** logo abaixo da opção, com o intervalo **salvo na sessão** (padrão: 1 a 100);
  - só **inteiros**, de −999.999 a 999.999, e aceita negativos; "De" maior que "Até" é aceito (os extremos são trocados);
  - os dois extremos podem sair; com quantidade maior que 1, o mesmo número pode sair de novo;
  - **entra na soma** e funciona com "Rolar de novo" e com o histórico, como os outros dados.
- RF-06.14 **Sortear letra de A a Z:**
  - dado **"Letra"** na tela de dados: as **26 letras**, sem Ç, fora da soma; com quantidade maior que 1, a mesma letra pode sair de novo;
  - fonte **"Letras"** na roleta (RF-06.3), para sortear **sem repetir** com a caixa "Retirar da roleta a opção sorteada" (RF-06.4), como no Stop/Adedonha. O giro entra no histórico como "Roleta (Letras): X".
- RF-06.15 **Dados no modo online:** com a [sala online](modo-online.md) aberta, os convidados acompanham os dados enquanto o host está nessas telas.
  - **Escolha:** na tela de dados, eles veem o que o host já escolheu (ex.: "2×d6 + 1×Moeda").
  - **Resultado:** todos veem quem rolou, os valores, a soma e, embaixo, as **jogadas anteriores** desde que a tela abriu (até 8), para comparar quem tirou o quê.
  - **Rolar no próprio celular:** com a tela de resultado aberta, cada convidado rola os mesmos dados quantas vezes quiser. Para ninguém precisar rolar antes, o host abre essa tela por **"Cada um rola"**, que aparece com um convidado conectado.
  - O sorteio é sempre do host, e toda jogada entra no histórico de dados, sem o nome de quem rolou.
  - **Quem não tem aparelho** rola no celular do host, que escolhe o nome em "Quem rola neste celular" (RF-14.5).
  - Uma jogada com dados personalizados demais para uma mensagem da sala mostra só a soma nos convidados.
- RF-06.16 **Roleta no modo online:** com a sala aberta, o disco aparece nos aparelhos dos convidados enquanto o host está na roleta, gira junto e para na mesma opção. Quem gira é o host, ou o convidado a quem ele pedir (RF-06.17). Quem entra depois do giro vê o disco já parado e o resultado.
- RF-06.17 **Pedir a um jogador:** com um convidado conectado, o host escolhe quem vai rolar os dados ou girar a roleta, como o mestre num RPG.
  - **Pedir:** o botão fica no rodapé da tela de dados ("Pedir a…"), da de resultado e da roleta ("Pedir a um jogador"). O diálogo "Quem vai rolar?" ou "Quem vai girar?" lista os convidados conectados; quem está sem aparelho joga no celular do host.
  - **No aparelho escolhido:** "Sua vez, <nome>!", quem pediu e o botão **Rolar** ou **Girar**. Os outros e o host veem "Aguardando <nome> rolar" ou "girar".
  - **Enquanto o pedido está aberto, só a pessoa escolhida joga.** Nos dados, a última jogada desce para as anteriores. Na roleta, as opções não mudam.
  - **O host pode cancelar o pedido ou jogar por ela** ("Rolar por <nome>", "Girar por <nome>"), por exemplo se ela perder a conexão, que a tela dele avisa.
  - O resultado aparece em todos os aparelhos com o nome de quem jogou. Atendido ou cancelado o pedido, a tela volta ao normal: nos dados, cada um rola quando quiser.
  - O sorteio continua sendo do host, e o histórico não guarda quem jogou.

## Regras confirmadas

- 2026-12-25 (Yuiti, #394 e #396): Dados e moeda e Roleta ganham versão online (RF-06.15, RF-06.16).
- 2026-12-29 (Yuiti): o host pode pedir a um jogador específico que role os dados ou gire a roleta, com as telas aprovadas (RF-06.17).

- 2026-12-05: os dados padrão incluem d8 e d12, e o dado "Jogadores" é a primeira opção da tela de dados, antes da moeda (RF-06.2, RF-06.9).
- 2026-12-05 (Yuiti): a roleta é um item próprio no menu, com os jogadores ou listas salvas na sessão, caixa "Retirar da roleta a opção sorteada", resultado no histórico e animação curta (RF-06.3, RF-06.4).
- 2026-12-05 (Yuiti): o sorteio de quem começa (RF-06.1) fica atendido pelo dado "Jogadores", pelo "Sortear" da partida e pelo Dedos na tela, sem tela nova.
- 2026-12-05: com mais de um dado do mesmo tipo, o resultado mostra a soma do tipo, a contagem das moedas e destaca o maior valor em verde e o menor em vermelho, mantendo a soma total (RF-06.10).
- 2026-12-06 (Yuiti): "Número" e "Letra" ficam na tela de dados, e a roleta ganha a fonte "Letras" para sortear letra sem repetir (RF-06.13, RF-06.14). Sortear jogador continua atendido pelo dado "Jogadores", pela roleta e pelo Dedos na tela, sem tela nova.
- 2026-12-08 (Yuiti): o histórico de jogadas vira ícone no topo da tela de dados e da roleta; na roleta, "Girar" fica num rodapé fixo; "Zerar" da tela de dados fica vermelho (RF-06.3, RF-06.11).
- 2026-12-15 (Yuiti): dados e roleta têm históricos separados, cada um só pelo ícone da sua tela, e a aba Ferramentas perde o botão "Histórico de jogadas" (RF-06.11, RF-01.13).

Decisões da implementação da roleta (2026-12-05), a validar:
- Trocar de lista, ligar ou desligar "Retirar da roleta a opção sorteada" e editar a lista em uso devolvem todas as opções à roleta.
- Excluir a lista em uso faz a roleta voltar para os jogadores.

## Itens em aberto

1. Confirmar com o Yuiti as escolhas do modo online (RF-06.15, RF-06.16): o histórico não guarda quem rolou; e não há rolagem secreta.
