# Dados e sorteios

> Fase: **1 (dados e moeda) e 4 (sorteio de quem começa e roleta)** · Status: **Dados e moeda implementados; roleta e sorteio de quem começa pendentes** · Requisitos: RF-06
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Dados virtuais, cara ou coroa, dados personalizados e, futuramente, roleta e sorteio de quem começa.

## RF-06 — Sorteios e aleatoriedade · Fase 4 (dados e cara ou coroa: Fase 1)
- RF-06.1 *(Fase 4)* Sorteio de quem começa.
- RF-06.2 *(Fase 1)* Dados virtuais, com a quantidade de dados por rolagem configurável:
  - dados padrão: **d4, d6, d10, d20 e d100**;
  - **dados personalizados** (ver RF-06.12);
  - dado **"Jogadores"**: as faces são os jogadores atuais da sessão, para sortear um jogador. Aparece só com 2 ou mais jogadores, acompanha quem entra e sai, não entra na soma, e com quantidade maior que 1 o mesmo jogador pode sair de novo. O nome "Jogadores" fica reservado.
- RF-06.3 *(Fase 4)* Roleta (com opções definidas pelo usuário ou com os jogadores).
- RF-06.4 *(Fase 4)* Sorteio **com ou sem reposição**, configurável por preset (sem reposição, a opção sorteada sai da roleta).
- RF-06.5 *(Fase 1)* A tela de resultado exibe **apenas a jogada atual**. As jogadas anteriores ficam no **histórico de resultados da sessão** (RF-06.11).
- RF-06.6 *(Fase 1)* Animação e som nos sorteios **não são requisito**. Basta exibir o resultado com clareza.
- RF-06.7 *(Fase 1)* **Cara ou coroa.**
- RF-06.8 *(Fase 1)* **Dados personalizados ficam salvos apenas na sessão** em que foram criados.
- RF-06.9 *(Fase 1)* **Tela única de dados e moeda:**
  - lista todas as opções, com a moeda primeiro: moeda, d4, d6, d10, d20, d100 e os dados personalizados da sessão;
  - cada opção tem controles **+ / −** para definir a quantidade;
  - é possível **combinar tipos diferentes** na mesma jogada (ex.: 1×d20 + 2×d6 + 1 moeda);
  - um botão **"Jogar"** rola tudo o que foi selecionado de uma vez;
  - um botão **"Adicionar dado personalizado"** cria um novo dado ali mesmo (RF-06.12);
  - ao voltar do resultado, **as quantidades escolhidas continuam selecionadas**.
- RF-06.10 *(Fase 1)* **Tela de resultado da jogada:**
  - mostra **cada valor individualmente** (ex.: "Moeda: Cara · d6: 3, 5 · d20: 14");
  - mostra a **soma total** dos valores numéricos (dados padrão e faces numéricas de dados personalizados). Moeda e faces de texto não entram na soma;
  - tem botão **"Rolar novamente"**, que rola de novo a mesma seleção, grava a nova jogada no histórico e mostra só o novo resultado (com a indicação "2ª rolagem", "3ª rolagem"…);
  - tem botão **"Voltar"** para a tela de dados.
- RF-06.11 *(Fase 1)* **Histórico de resultados da sessão:** na tela de dados, um botão abre a lista das jogadas feitas na sessão.
- RF-06.12 *(Fase 1)* **Dados personalizados:**
  - criados pela opção **"Adicionar dado personalizado"** na tela de dados;
  - o usuário informa a **quantidade de faces** e **escreve o valor de cada face**;
  - o dado recebe um **nome** e passa a aparecer **junto com os dados padrão**, com seus controles + / −;
  - é possível criar **vários** dados personalizados na mesma sessão;
  - podem ser **editados e excluídos**;
  - as faces são **apenas texto livre** (sem cores ou imagens);
  - faces **numéricas entram na soma** (RF-06.10). Faces de texto não entram.
