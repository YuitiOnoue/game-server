# Dados e sorteios

> Requisitos: RF-06 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Dados virtuais, cara ou coroa, dados personalizados e, futuramente, roleta e sorteio de quem começa.

## RF-06 — Sorteios e aleatoriedade
- RF-06.1 Sorteio de quem começa.
- RF-06.2 Dados virtuais, com a quantidade de dados por rolagem configurável:
  - dados padrão: **d4, d6, d8, d10, d12, d20 e d100**;
  - **dados personalizados** (ver RF-06.12);
  - dado **"Jogadores"**: as faces são os jogadores atuais da sessão, para sortear um jogador. Aparece só com 2 ou mais jogadores, como primeira opção da lista, acompanha quem entra e sai, não entra na soma, e com quantidade maior que 1 o mesmo jogador pode sair de novo. O nome "Jogadores" fica reservado.
- RF-06.3 Roleta (com opções definidas pelo usuário ou com os jogadores).
- RF-06.4 Sorteio **com ou sem reposição**, configurável por preset (sem reposição, a opção sorteada sai da roleta).
- RF-06.5 A tela de resultado exibe **apenas a jogada atual**. As jogadas anteriores ficam no **histórico de resultados da sessão** (RF-06.11).
- RF-06.6 Animação e som nos sorteios **não são requisito**. Basta exibir o resultado com clareza.
- RF-06.7 **Cara ou coroa.**
- RF-06.8 **Dados personalizados ficam salvos apenas na sessão** em que foram criados.
- RF-06.9 **Tela única de dados e moeda:**
  - lista todas as opções nesta ordem: dado "Jogadores" (quando existe, RF-06.2), moeda, d4, d6, d8, d10, d12, d20, d100 e os dados personalizados da sessão;
  - cada opção tem controles **+ / −** para definir a quantidade;
  - é possível **combinar tipos diferentes** na mesma jogada (ex.: 1×d20 + 2×d6 + 1 moeda);
  - um botão **"Jogar"** rola tudo o que foi selecionado de uma vez;
  - um botão **"Adicionar dado personalizado"** cria um novo dado ali mesmo (RF-06.12);
  - ao voltar do resultado, **as quantidades escolhidas continuam selecionadas**.
- RF-06.10 **Tela de resultado da jogada:**
  - mostra **cada valor individualmente** (ex.: "Moeda: Cara · d6: 3, 5 · d20: 14");
  - mostra a **soma total** dos valores numéricos (dados padrão e faces numéricas de dados personalizados). Moeda e faces de texto não entram na soma;
  - quando um tipo tem **mais de um valor** na jogada: mostra a **soma daquele tipo** (ex.: "Soma do d6: 14"); na moeda e nos dados com faces de texto, mostra a **contagem de cada face** (ex.: "Cara: 2 · Coroa: 1"); e **circula o maior valor em verde e o menor em vermelho** (todos os empatados; sem destaque quando todos os valores são iguais);
  - tem botão **"Rolar novamente"**, que rola de novo a mesma seleção, grava a nova jogada no histórico e mostra só o novo resultado (com a indicação "2ª rolagem", "3ª rolagem"…);
  - tem botão **"Voltar"** para a tela de dados.
- RF-06.11 **Histórico de resultados da sessão:** na tela de dados, um botão abre a lista das jogadas feitas na sessão.
- RF-06.12 **Dados personalizados:**
  - criados pela opção **"Adicionar dado personalizado"** na tela de dados;
  - o usuário informa a **quantidade de faces** e **escreve o valor de cada face**;
  - o dado recebe um **nome** e passa a aparecer **junto com os dados padrão**, com seus controles + / −;
  - é possível criar **vários** dados personalizados na mesma sessão;
  - podem ser **editados e excluídos**;
  - as faces são **apenas texto livre** (sem cores ou imagens);
  - faces **numéricas entram na soma** (RF-06.10). Faces de texto não entram.

## Regras confirmadas

- 2026-12-05: os dados padrão incluem d8 e d12, e o dado "Jogadores" é a primeira opção da tela de dados, antes da moeda (RF-06.2, RF-06.9).
- 2026-12-05: com mais de um dado do mesmo tipo, o resultado mostra a soma do tipo, a contagem das moedas e destaca o maior valor em verde e o menor em vermelho, mantendo a soma total (RF-06.10).
