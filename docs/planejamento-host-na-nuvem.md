# Planejamento — processamento das salas online na nuvem

> Issue principal: [#469](https://github.com/YuitiOnoue/game-server/issues/469).
> Regras confirmadas pelo Yuiti em 2026-12-31. Este documento descreve a evolução planejada, não o comportamento já implementado.
> Requisitos vigentes: [Modo online](requisitos/funcionalidades/modo-online.md), [Campainha online](requisitos/funcionalidades/campainha.md) e [Requisitos gerais](requisitos/geral.md).

## Objetivo e escopo

Permitir que as partidas online continuem quando o aplicativo do host perde o foco, entra em segundo plano, é suspenso ou fechado. O host continua sendo o administrador da sala, mas não precisa manter seu aparelho executando as regras dos jogos migrados.

A evolução aproveita o Worker e os Durable Objects da Cloudflare já utilizados pelo projeto. Não depende de manter a tela ligada, de execução contínua em segundo plano no Android ou iOS, nem de impedir que o navegador/PWA suspenda a página. O modo offline continua disponível sem internet.

A mudança complementa a recuperação de jogadas da [issue #299](https://github.com/YuitiOnoue/game-server/issues/299) e a transferência de host da [issue #134](https://github.com/YuitiOnoue/game-server/issues/134). Nenhuma alteração de comportamento é realizada neste PR de planejamento.

## Regras confirmadas

### 1. Privacidade e armazenamento temporário (RF-14.7, RF-14.8, RF-14.11, RNF-05)

- O modo online na nuvem pode armazenar temporariamente os dados estritamente necessários à execução da sala: jogadores e vínculos, estado e identificadores da partida e da rodada, votos, palavras e papéis secretos, respostas, cronômetros, pontuação e resultados ainda não sincronizados.
- O host mantém uma cópia local sincronizada dos dados pertinentes à sessão e à partida. O histórico definitivo, os perfis, os presets e os bancos personalizados de perguntas, palavras e personagens permanecem locais. Apenas os conteúdos selecionados e necessários à partida atual podem ir à nuvem.
- Não haverá contas, coleta de dados pessoais para identificação externa, histórico permanente do jogo na nuvem nem envio de segredos a quem não tem autorização para vê-los.
- O servidor valida a identidade e a permissão de cada ação e envia projeções do estado específicas para cada jogador, sem expor votos, respostas ou segredos indevidos. Não registrar esses conteúdos em logs técnicos.
- Ao encerrar ou expirar a sala, excluir os dados temporários ativos, inclusive resultados pendentes. A implementação deve verificar os mecanismos de exclusão, retenção e recuperação do provedor, sem presumir que exclusão lógica elimina instantaneamente cópias internas de infraestrutura.
- O processamento no host conserva o modelo de repasse, sem persistência do estado do jogo na nuvem.

### 2. Continuidade sem o host (RF-14.7, RF-14.9, RF-14.13)

- No modo nuvem, o jogo continua quando o host minimiza o app, troca de aplicativo, bloqueia a tela, perde internet ou fecha completamente o aplicativo, desde que o serviço online esteja disponível e a sala permaneça ativa.
- O servidor recebe e valida as jogadas dos convidados, controla os cronômetros, aplica as regras, atualiza pontuações e realiza transições automáticas mesmo com o host desconectado.
- Uma etapa que exige uma decisão, controle manual ou participação do próprio host aguarda essa ação; não se automatiza uma decisão que não seja prevista nas regras do jogo.
- **Só o host avança a rodada**, também no modo nuvem *(decidido pelo Yuiti em 2026-12-31)*. Com o host fora, a partida segue até o fim da rodada ou da vez e aguarda ele voltar. É o caso de "Mais uma rodada?" no Stop (STP-05.6), "Próxima vez" no Meu top 5 (TOP-03.5), a escolha das frases em Adivinhe a frase (FRA-04.1) e "Zerar" na Campainha (RF-19.4). Encerrar a partida e corrigir pontos também continuam com ele.
- Quem joga sem aparelho usa o celular do host (RF-14.5). A vez dessa pessoa também aguarda o host voltar.
- A ausência não transfere a autoridade administrativa. Ao voltar, o host recupera a mesma identidade e sala e sincroniza o estado atual.
- No modo host, continuam valendo as garantias vigentes de reconexão e de preservação das jogadas compatíveis no aparelho dos convidados.

### 3. Expiração e atividade da sala (RF-14.10)

- A ausência do host, por si só, deixa de ser motivo para encerrar uma sala que continua em uso no modo nuvem.
- Todos desconectados: encerrar após 30 minutos.
- Pelo menos um jogador conectado, mas sem nenhuma interação real: encerrar após 2 horas.
- Partida com cronômetro em andamento: manter ativa enquanto o cronômetro estiver em andamento.
- Avisar os jogadores conectados 5 minutos antes do encerramento por inatividade, oferecendo ação para manter a sala aberta. Qualquer jogador pode fazê-lo.
- Jogadas e interações reais renovam a atividade. Pings, verificações de conexão e reconexões automáticas não renovam o prazo de inatividade.
- O encerramento explícito da sala ou da sessão pelo host é imediato e prevalece sobre as demais regras. Excluir o estado temporário e notificar os convidados.
- A implementação deve definir a precedência entre cronômetro ativo e todos desconectados, e o comportamento dos prazos no modo host, preservando o funcionamento atual como alternativa até a definição. Não usar um cronômetro sem limite para manter uma sala ociosa indefinidamente.

### 4. Custo zero, infraestrutura e switches (RF-14, RNF-12)

O plano gratuito da Cloudflare é um requisito obrigatório, mesmo que implique indisponibilidade temporária do modo online. Não habilitar cobrança adicional nem exigir infraestrutura paga.

- Usar Durable Objects por sala e hibernação de WebSockets; processar sob demanda, em ações ou transições necessárias.
- Representar os cronômetros por horários de término e calcular a exibição nos aparelhos, sem consultas ou gravações a cada segundo. Usar alarmes para transições automáticas e expiração.
- Persistir mudanças relevantes e transmitir atualizações apenas quando o estado mudar; agrupar operações quando seguro, sem perder confirmações ou comprometer a consistência.
- Monitorar o consumo agregado de requisições, processamento, leituras, gravações, exclusões e armazenamento, considerando DEV e produção. Medir o consumo real por partida antes de definir capacidade; verificar os limites e a política vigente na [documentação da Cloudflare](https://developers.cloudflare.com/durable-objects/platform/pricing/).
- Quando houver indicação de esgotamento da capacidade, impedir temporariamente a abertura de novas salas online e informar a indisponibilidade. Preservar a última cópia sincronizada no host e tentar recuperar salas não expiradas quando o serviço voltar. O offline permanece funcional.
- O modelo de repasse também depende da Cloudflare: não garantir que salas existentes, troca de modo, aviso de indisponibilidade pelo servidor ou limpeza pontual funcionem enquanto a plataforma estiver bloqueada. Prever mensagem local em caso de falha e retomada da limpeza quando o serviço voltar.

Modos de processamento online:

- **Na nuvem (recomendado):** padrão para jogos já migrados, se habilitado pelo switch global.
- **No aparelho do host:** alternativa com o comportamento atual; a nuvem apenas repassa mensagens.
- **Switch global:** desabilitar o novo processamento para novas partidas sem publicar outra versão do app. A definição e distribuição dessa configuração não devem exigir um serviço pago.
- **Escolha por sala:** o host pode escolher o modo ao abrir a sala e alterá-lo entre partidas, sem mudar o código nem desconectar os convidados.
- Jogos não migrados continuam no processamento no host, com indicação clara. Não trocar o processamento durante uma partida em andamento, nem fazer fallback automático no meio dela.
- Definir no protocolo como o switch global afeta salas existentes; a troca deve respeitar a autoridade do estado da partida em curso. A configuração de processamento é independente dos presets dos jogos.

### 5. Motor de regras compartilhado e modo offline (RF-14, RF-14.16, RNF-01)

Ter três modos de operação, sem duplicação das regras:

- **Offline:** regras e banco local no aparelho; nenhuma dependência de rede.
- **Online no host:** regras no aparelho do host, com mensagens repassadas pela sala.
- **Online na nuvem:** regras e estado autoritativo temporário no servidor; aparelhos enviam ações e recebem as projeções permitidas.

Manter as regras em TypeScript puro, compartilhadas a partir de `src/domain/`, sem dependências de React Native ou da infraestrutura da Cloudflare. Separar regras, armazenamento, transporte, relógio, aleatoriedade e apresentação para permitir testes determinísticos.

Migrar um jogo ou ferramenta por vez, com ativação gradual. Testar a equivalência dos resultados para as mesmas ações, estado inicial e entradas de tempo/aleatoriedade nos modos suportados. Não introduzir regressão no offline, no modo misto ou no modelo online atual.

### 6. Interface do host e dos convidados (RF-14.2, RF-14.6, RF-14.14)

Na tela de configurações da sala, mostrar a escolha de processamento com uma explicação breve:

- **Na nuvem (recomendado):** “O jogo continua mesmo com o aplicativo do host fechado.”
- **No aparelho do host:** “O host precisa manter o aplicativo ativo.”
- Indicar que a alteração está disponível entre partidas e que determinado jogo pode ainda não oferecer o modo nuvem. Mostrar o modo efetivo na tela da sala de maneira discreta.
- Na escolha do modo nuvem, avisar que a partida espera o host para avançar a rodada e na vez de quem joga sem aparelho.
- Sincronizar automaticamente ao voltar ao app, sem confirmação adicional para minimizá-lo ou fechá-lo no modo nuvem. Ao escolher o modo host, explicar sua limitação.

Os convidados não precisam configurar o modo. A ausência do host é transparente enquanto o jogo está funcionando. Mostrar apenas avisos acionáveis:

- “Aguardando o host” quando uma ação exclusiva dele for necessária.
- “Reconectando…” quando o aparelho estiver sem conexão.
- “Serviço online temporariamente indisponível” quando o serviço falhar.
- Aviso de expiração por inatividade, com opção de manter a sala aberta.

Preservar os segredos, textos em PT-BR e o [guia de interface](interface.md). Não apresentar a partida como parada se as jogadas ainda podem ser processadas.

### 7. Recuperação, sincronização, transferência de host e histórico (RF-14.9, RF-14.13, RF-14.15)

- No modo nuvem, o servidor é a única autoridade da partida. Ao reabrir o app ou recuperar a internet, o host restaura a sala e recebe o estado atual; dados locais desatualizados não substituem a versão autoritativa.
- Se o Durable Object hibernar ou reiniciar, recuperar o estado temporário persistido. Persistir ações aceitas e sua identificação de maneira consistente, para confirmar somente o que foi efetivamente registrado.
- Jogadas duplicadas devem produzir efeito uma única vez; rejeitar ações incompatíveis com a partida, rodada, versão ou fase atual. A reconexão dos convidados deve preservar identidade e tela.
- O host mantém a última cópia sincronizada localmente. Se a sala expirar, preservá-la sem representar a partida como integralmente recuperada. Não converter automaticamente uma partida online em offline após uma falha.
- Se uma partida terminar enquanto o host estiver fora, seu resultado fica disponível para sincronização posterior enquanto a sala existir. Registrar o histórico definitivo no aparelho de forma idempotente. A expiração ou encerramento antes da sincronização pode perder as alterações que ainda não chegaram ao host; não prometer recuperação dessas informações após a exclusão.
- No modo nuvem, permitir transferência de host durante uma partida, com convite explícito do host e aceite do convidado elegível.
- Manter a transferência apenas entre partidas no modo host.
- A transferência preserva o código da sala, jogadores e vínculos, segredos, estado, cronômetros e pontuação. A autoridade passa uma única vez, com revogação da credencial anterior; se falhar ou for recusada, o host original mantém o controle.
- Nunca promover automaticamente um convidado a host. Preservar as garantias existentes de transferência de sessão e esclarecer a responsabilidade pelo histórico quando a autoridade muda.

## Ordem de desenvolvimento proposta

A evolução é candidata a uma nova fase do roadmap. A numeração e a ordem final serão definidas antes do desenvolvimento. O planejamento não autoriza iniciar código nem altera os status dos requisitos atuais.

1. **Fundação da arquitetura (alta):** protocolo, estado temporário, autoridade única, motor de regras compartilhado e suporte aos modos de processamento. As regras já estão em `src/domain/`, mas no Impostor e no Stop as jogadas dos convidados são gravadas direto no banco do host (`src/hooks/use-*-online.ts`). Conferir os demais jogos e prever a separação dessa parte em cada migração.
2. **Gerenciamento da sala (média):** expiração por atividade, switches global e por sala, controle de consumo e mensagens de indisponibilidade.
3. **Campainha online (baixa a média):** piloto de processamento na nuvem para validar o ciclo da sala, ordenação de jogadas e funcionamento sem o host ativo até o fim da rodada. A Campainha não tem segredos, cronômetro nem histórico, então não valida essas partes.
4. **Recuperação e sincronização (alta):** consolidação de persistência, reconexão, deduplicação, cópia local e histórico. As garantias mínimas de autoridade, persistência e deduplicação devem existir desde a fundação/piloto, antes de habilitar o modo nuvem.
5. **Transferência de host (média a alta):** permitir troca segura durante partidas processadas na nuvem.
6. **Migração progressiva (variável):** começar pelo Stop, como segundo piloto, para validar respostas secretas, cronômetro, pontuação e histórico antes dos demais. Uma entrega por jogo ou ferramenta, com testes de equivalência e manutenção do processamento no host.
7. **Validação final (média):** privacidade, consumo, concorrência, falhas, desempenho e compatibilidade entre dispositivos.

A issue principal acompanha as entregas; criar issues secundárias apenas quando forem planejadas para execução. Branches e PRs seguem o [AGENTS.md](../AGENTS.md#trabalho-em-paralelo-claude-codex-e-pessoas).

## Critérios de aceitação e validação

- Testar o host minimizado, bloqueado, fechado e sem internet, em Android, iPhone e PWA/navegador; verificar que os convidados jogam e que somente etapas dependentes do host aguardam.
- Testar retorno do host e do convidado, reinício/hibernação do servidor, mensagens repetidas, atrasadas e concorrentes, e sincronização de resultados sem duplicar histórico.
- Testar cronômetros e expiração com relógio controlado, avisos, renovação de atividade, ausência de renovação por ping, encerramento explícito e exclusão dos dados.
- Testar isolamento dos segredos, autenticação e troca de host, inclusive tentativa de ação com credencial antiga, versões incompatíveis e troca de processamento fora de uma partida.
- Medir o consumo real no ambiente de desenvolvimento, inclusive com múltiplas salas e cotas indisponíveis; confirmar que não há trabalho periódico desnecessário e que o offline continua funcionando.
- Cobrir as regras com testes unitários e os fluxos online com testes de integração e ponta a ponta, incluindo Chrome e WebKit. Validar suspensão real em celulares, pois os navegadores de teste não reproduzem todas as condições do sistema.
- Atualizar os requisitos vigentes, registro de IDs, roadmap e guia de interface nos PRs de implementação conforme o escopo; evitar duplicar este planejamento nos requisitos. Não marcar comportamento como implementado antes de sua entrega e validação.

## Detalhes a resolver antes da ativação

- Precedência dos prazos de expiração quando todos estão desconectados e existe cronômetro em andamento; política de expiração no modo host.
- Armazenamento, retenção do provedor, tratamento de resultados não sincronizados e recuperação após indisponibilidade, respeitando a exclusão dos dados ao encerrar a sala.
- Histórico de restauração: o Durable Object com SQLite pode ser [restaurado para qualquer ponto dos últimos 30 dias](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/). Confirmar se `deleteAll()` apaga também esse histórico antes de gravar segredos do jogo na nuvem e, se não apagar, decidir com o Yuiti como cumprir o RF-14.11.
- Local da configuração global, distribuição, compatibilidade de versões e política de desativação para salas existentes sem troca de autoridade durante a partida.
- Contrato de ações, versões de estado, confirmação, projeções por jogador, relógio, aleatoriedade e sincronização com o banco local.
- Orçamento real por sala, limites vigentes da Cloudflare e estratégia para detectar indisponibilidade sem depender de uma chamada adicional ao serviço já bloqueado.
- Numeração da fase, sequência final de implementação e critérios de ativação por jogo.

Esses detalhes são decisões técnicas pendentes, não mudanças nas regras confirmadas.
