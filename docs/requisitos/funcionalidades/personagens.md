# Sorteio de personagens

> Requisitos: RF-16 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Sorteia para cada jogador um personagem entre os que ele tem liberados (agentes, campeões, heróis, decks…), separado do sorteio de times. Genérico: não depende de nenhum jogo.

## RF-16 — Sorteio de personagens
- RF-16.1 **Listas de personagens globais:** valem para todas as sessões (como os presets) e são criadas, editadas e excluídas na tela "Sortear personagens". Cada lista tem um nome único, sem diferenciar maiúsculas e acentos (ex.: o nome do jogo, "Valorant"). Ao salvar uma lista nova, ela passa a ser a escolhida no sorteio da sessão. Sair da lista com mudança não salva pergunta "Descartar alterações?" antes.
- RF-16.2 **Formato:** uma caixa de texto com uma linha por jogador, `Nome; personagem1, personagem2, …`. Um nível opcional de 1 a 10 fica no meio: `Nome; 7; personagem1, …` (usado no ranqueado por níveis, RF-02.3.5).
  - Linhas vazias são ignoradas; personagem repetido na mesma linha conta uma vez; jogador repetido é erro.
  - Uma prévia embaixo mostra os jogadores, o nível, quantos personagens cada um tem, o total de personagens diferentes e as linhas com erro. Não salva com erro.
- RF-16.3 O jogador da sessão é ligado à linha da lista pelo **nome**, sem diferenciar maiúsculas e acentos.
- RF-16.4 **Jogador fora da lista:** a tela marca "sem lista" ao lado dele e avisa; "Sortear" não sorteia e pede para informar. "Informar na lista" abre a lista com uma linha `Nome; ` para cada um que falta. Também dá para desmarcá-lo em "Quem participa". A lista nova já vem com uma linha para cada jogador da sessão.
- RF-16.5 **Repetição:** **"Não repete no time"** (usa os times do último sorteio de times, RF-02.9; padrão quando existe sorteio de times), **"Ninguém repete"** (padrão sem sorteio de times) ou **"Pode repetir"**.
  - O app sempre encontra um sorteio sem repetição quando existe. Quando não existe (ex.: dois jogadores do mesmo time com o mesmo único personagem), quem sobrou recebe um dos seus, aparece como "(repetido)" e a tela avisa.
  - Quem participa mas ficou fora do último sorteio de times forma um grupo à parte ("Sem time").
- RF-16.6 **Resultado na mesma tela:** a lista de jogadores com o personagem de cada um, agrupada por time na regra "Não repete no time". **"Sortear de novo"** refaz o sorteio. O último sorteio fica salvo na sessão; a configuração (lista, repetição, quem participa) também.
- RF-16.7 **Compartilhar por texto:** "Compartilhar" na lista abre o compartilhamento do celular com o texto no formato do RF-16.2. No outro aparelho, colar o texto numa lista nova recria a lista.
- RF-16.8 **Personagens no modo online:** com a [sala online](modo-online.md) aberta e um sorteio feito, enquanto o host está em "Sortear personagens", cada convidado vê "Seu personagem: Jett" e, embaixo, os de todos. "Sortear de novo" atualiza os aparelhos. Só o host sorteia.

## Regras confirmadas

- 2026-12-25 (Yuiti, #394 e #397): os convidados veem o sorteio de personagens no próprio aparelho (RF-16.8).

Decisões de 2026-12-09 (Yuiti):
- Sorteio de personagens é uma tela própria, separada de "Sortear times"; a lista é informada e configurada nela.
- Jogador sem lista é sinalizado no sorteio, que pede para informar a lista (RF-16.4).
- Nível de 1 a 10, com um modo do ranqueado que ignora os resultados da sessão (RF-02.3.5).
- Sem funções (ex.: Duelista, Controlador). Compartilhar só por texto (RF-16.7).
