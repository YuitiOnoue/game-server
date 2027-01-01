# Quem é mais provável?

> Prefixo: QMP · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-04, RF-09, RF-10, RF-14, RF-15.

## Resumo do jogo

Jogo social exclusivamente online, sem times. Todos escrevem uma pergunta e, a cada uma, votam em segredo numa pessoa do grupo. O resultado pode ser aberto ou oculto; o placar final é obrigatório.

## Requisitos

### QMP-01 — Configuração

- Pelo menos três jogadores, cada um com um aparelho conectado, inclusive o host. Participantes fixos até o fim; quem chega depois joga a próxima partida. A sala tem um jogo online por vez (FRA-01.4).
- Escolher as categorias das sugestões, duração dinâmica (padrão) ou 5, 10, 15, 20 perguntas concluídas, resultado aberto (padrão) ou oculto, e timer opcional (desligado por padrão).

### QMP-02 — Perguntas

- Banco inicial de 180 perguntas originais em PT-BR: Engraçadas (17), Cotidiano (17), Viagens (17), Festas (17), Personalidade (16), Situações hipotéticas (16), Amizades (20), Polêmicas (20), Sem filtro (20) e Vida adulta (20). Todas configuráveis; Polêmicas e Sem filtro desativadas por padrão. Banco permanente editável pelo host, com criação, edição e exclusão de perguntas próprias.
- **Fase de escrita:** a partida começa com cada pessoa escrevendo uma pergunta no próprio aparelho. Abaixo do campo ficam cinco sugestões aleatórias distintas do banco selecionado, se disponíveis; tocar numa delas preenche o campo com o final da frase, já que o começo (“Quem é mais provável de…”) fica escrito acima dele, que pode ser editado antes do envio, e dá para sortear outras. Cada um envia uma pergunta, e a tela mostra só quantos já escreveram. A última pergunta enviada abre a votação. Quando as perguntas escritas acabam, todos escrevem de novo.
- O host pode continuar sem esperar quem falta. O jogo segue com as perguntas já enviadas ou, se não houver nenhuma, sorteia uma do banco selecionado. A fase de escrita não tem timer.
- Todos também podem escrever perguntas extras durante a votação e o resultado, sem interromper a votação nem o timer. O diálogo oferece as mesmas sugestões. Enviar não encerra o diálogo. Perguntas inválidas ou repetidas não entram na fila.
- As contribuições são anônimas para o grupo, e a próxima pergunta é sorteada entre as contribuições inéditas, sem repetir perguntas. A pergunta em andamento nunca é trocada por uma contribuição.
- Cada jogador pode ter até cinco contribuições pendentes. Sortear uma delas libera uma vaga para quem a enviou. O envio de perguntas tem confirmação própria e usa um caminho separado do voto guardado (RF-14.9).
- Ao encerrar, o host pode selecionar contribuições para o banco permanente, sem salvar automaticamente.

### QMP-03 — Votação e apuração

- Um voto confirmado por participante e por pergunta, inclusive em si mesmo. O host valida a identidade, a partida e a pergunta. Antes de todos confirmarem, só aparece o progresso; nenhum convidado recebe votos individuais ou totais parciais.
- Após todos votarem, mostrar os mais votados nos dois modos, inclusive todos os empatados. Resultado aberto: totais agregados (inclusive zero), quem ganhou ponto e placar parcial. Resultado oculto: somente os mais votados; não guardar os totais nem os IDs de quem pontuou por pergunta e não enviar ou mostrar o placar parcial. Nunca divulgar a lista de votos individuais. Na configuração, explicar que o modo aberto mostra quem pontuou e, com um único mais votado, permite deduzir o voto dessas pessoas. No oculto, o placar final pode revelar quem pontuou se houver somente uma pergunta concluída.
- Quem vota em qualquer um dos mais votados ganha um ponto, inclusive em empate. O placar final é obrigatório nos dois modos, com empate permitido. Ambos ficam fora do ranking geral (RF-02.3).

### QMP-04 — Andamento

- Timer opcional de 15, 30, 60 ou 90 s (30 s ao ativar). Ao zerar, apenas avisa. O host pode esperar, pular a pergunta ou encerrar; pular não registra resultado parcial nem pontos. A quantidade configurada conta perguntas concluídas. No dinâmico, o host decide quando encerrar. Se ele continuar sem esperar e não houver pergunta escrita nem inédita no banco, o jogo termina.
- Em desconexão, aguardar reconexão do mesmo participante, sem repetir votos. O host pode pular a pergunta ou encerrar. Não há passa e repassa. Com a partida em andamento, remover um participante na tela Jogadores avisa que ela não continua sem a pessoa (RF-01.7). A retomada preserva a partida na mesma sala, enquanto disponível.
- Ao sincronizar a tela do convidado, o host envia o tempo restante do cronômetro, em milissegundos. Versões da página anteriores ao jogo mostram o aviso de atualização (RF-14.18).

### QMP-05 — Resultado e histórico

- Guardar resumo de cada pergunta concluída e os mais votados, com totais e quem pontuou apenas no modo aberto. Guardar placar final nos dois modos. Não guardar quem votou em quem no histórico nem revelar detalhes ocultos na consulta ou imagem. Registrar uma única partida; sem perguntas concluídas, não há histórico.
- Na sala, enviar somente o resultado atual durante a partida; no fim, enviar o placar e uma pergunta por página sob demanda, respeitando o limite de mensagens (RF-14.13). O resumo local permanece completo; não transmitir votos individuais ou detalhes ocultos.
- Compartilhar imagem no host, convidado e histórico, com a moldura compartilhada de FRA-05.4. Sem votos individuais; alternativa de download ou texto conforme plataforma.

## Fluxo de telas

Partida online → configuração (T2) → jogo (T4: escrita e votação) → resultado (T5) → menu. Banco de perguntas T6 e edição T3. Convidado segue o template da sala; a escrita de perguntas extras usa diálogo sem interromper a partida. Histórico T6. Aplicar o [guia de interface](../../interface.md).

## Regras confirmadas

- 2026-12-31 (Yuiti) — Somente online, um aparelho por jogador, voto em si mesmo, timer opcional, banco permanente editável, histórico agregado e espera pela reconexão com opção de pular.
- 2026-12-31 (Yuiti) — Detalhes de configuração, critérios de interface, pontuação e compartilhamento de imagem aprovados.
- 2026-12-31 (Yuiti) — Escrita disponível durante a partida, cinco sugestões editáveis com novo sorteio, contribuições prioritárias, anônimas, envio independente da votação e salvamento seletivo pelo host.
- 2026-12-31 (Yuiti) — Duração dinâmica por padrão, pontuação por voto em qualquer pessoa mais votada, placar final obrigatório. Resultado aberto ou oculto, com mais votados nos dois modos e totais, quem pontuou e placar parcial somente no aberto. Histórico e imagem respeitam a configuração.
- 2026-12-31 (Yuiti) — No resultado aberto, quem pontuou pode ter seu voto deduzido quando há uma única pessoa mais votada. Quem preferir ocultar esse detalhe escolhe o resultado oculto na configuração.
- 2026-12-31 (Yuiti) — 180 perguntas em dez categorias, com Amizades, Polêmicas, Sem filtro e Vida adulta; as categorias Polêmicas e Sem filtro começam desativadas.
- 2027-01-01 (Yuiti) — Todos escrevem uma pergunta, com cinco sugestões do banco listadas abaixo do campo.
