# Versão web

> Requisitos: RF-15 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

O app completo publicado como página web, para que qualquer pessoa conduza a sessão pelo navegador, inclusive no iPhone, sem instalar nada da loja. É a mesma base de código do app, gerada pelo Expo para a web.

## RF-15 — Versão web
- RF-15.1 **Página publicada:** o app fica num endereço público, com as mesmas telas e funcionalidades do app instalado. As exceções são só os recursos que o navegador não oferece (RF-15.6).
- RF-15.2 **Navegadores:** funciona nas versões atuais do Chrome, Edge, Firefox e Safari, no celular e no computador.
- RF-15.3 **Dados no navegador:** sessões, jogadores, presets e histórico ficam salvos no próprio navegador, como no app (RNF-04). Não há conta nem sincronização entre aparelhos. O app não pede ao navegador armazenamento persistente; a proteção contra perda é a cópia de segurança (RF-15.9).
- RF-15.4 **Instalar na tela inicial (PWA):** a página pode ser adicionada à tela inicial, com ícone e nome do app, e abre em tela cheia, sem a barra de endereço. No Android, o Chrome oferece "Instalar app"; no iPhone, é "Adicionar à Tela de Início" no Compartilhar do Safari.
- RF-15.5 **Offline:** depois da primeira visita, a página abre e funciona sem internet (RNF-01). Na primeira visita o navegador guarda todos os arquivos do app de uma vez; daí em diante a página abre do que foi guardado, com ou sem internet. Em navegadores sem leitor de QR próprio (RF-15.11), é preciso ter internet para baixar o leitor alternativo. Depois de carregado, ele lê mesmo sem rede.
- RF-15.6 **Recursos do aparelho:** a tela ligada (RNF-07) usa a API do navegador quando existe; se o navegador recusar, nada quebra. A vibração funciona onde o navegador permite; onde não permite (ex.: Safari do iPhone), fica só o aviso na tela.
- RF-15.7 **Aviso no iPhone:** no Safari do iPhone ou do iPad, sem a página instalada, a tela inicial sugere adicionar à Tela de Início ("Para não perder os dados, toque em Compartilhar e depois em Adicionar à Tela de Início."), porque o Safari pode apagar os dados de um site que fica semanas sem ser aberto. O botão **Entendi** esconde o aviso de vez naquele navegador.
- RF-15.8 **Nova versão:** quando sai uma versão nova, o navegador a baixa em segundo plano e a tela inicial mostra "Nova versão disponível." com o botão **Atualizar**, sem perder os dados. Até a pessoa tocar em Atualizar, o app segue na versão que está aberta, então nada muda no meio de uma partida. Ao atualizar, as abas abertas do app recarregam na versão nova. Uma aba em modo temporário só recarrega após a pessoa confirmar naquela aba (RF-15.13); até lá, os arquivos da versão dela continuam guardados, e todas as telas abrem, com ou sem internet. Com a página aberta por muito tempo, o app procura versão nova sempre que volta a ficar visível. Em **Novidades**, é possível buscar atualizações manualmente e consultar o resultado. A atualização pronta gera um aviso in-app sobreposto no topo das telas seguras do host (tela inicial, Novidades e listas de sessões) e na escolha de nome sem edição ou espera sem jogo do convidado, sem remover a ação persistente. Mesmo com uma atualização pendente, a busca consulta a versão mais recente. Não há recarga automática por atualização opcional; a incompatibilidade da sala mantém o fluxo próprio (RF-14.18).
  - **Convidado:** a página da sala (RF-14.3) exibe o aviso e a ação **Atualizar** na escolha de nome sem texto em edição e na espera sem jogo ou jogada pendente. Durante um jogo ou edição, adia o aviso. A troca automática só ocorre por incompatibilidade (RF-14.18). Quando o navegador oferece Web Locks, uma aba do host só deixa outra aba atualizar se estiver na tela inicial, em Novidades, em Ajustes ou nas listas de sessões, e uma aba de convidado, na escolha de nome ou na espera, sem jogo nem edição. Fora disso, a atualização não acontece e o app pede para fechar as outras abas ou voltar nelas à tela inicial.
- RF-15.9 **Cópia de segurança:** a tela **Cópia de segurança** (T2, ação principal **Exportar**), aberta em **Ajustes**, existe só na versão web por enquanto.
  - RF-15.9.1 **Exportar** baixa um arquivo `auxiliar-de-jogos-AAAA-MM-DD.json` com todos os dados do app (sessões, jogadores, partidas, presets, dicionário, históricos e preferências) e mostra "Cópia salva: <nome do arquivo>". Não pede permissão nenhuma ao aparelho.
  - RF-15.9.2 **Importar** abre a escolha de arquivo do navegador. Depois de conferir o arquivo, pergunta "Importar cópia?" com a data da cópia e quantas sessões ela tem, avisando que todos os dados do navegador serão trocados pelos dela. Ao confirmar, troca tudo e volta à tela inicial.
  - RF-15.9.3 **Arquivo só com dados:** o arquivo é texto (JSON), nada nele vira código. Ao importar, o app confere cada tabela e cada campo (nome conhecido, tipo, opções permitidas, obrigatório, tamanho máximo), inclusive a estrutura dos campos JSON. Exige todas as tabelas e colunas da versão declarada e recusa o arquivo inteiro se algo estiver fora disso, sem mudar nada: "Esse arquivo não é uma cópia de segurança do Auxiliar de Jogos." ou "O arquivo da cópia está danificado ou foi alterado.". A troca é feita de uma vez: se falhar no meio, os dados ficam como estavam.
  - RF-15.9.4 **Versões:** uma cópia feita numa versão mais antiga do app pode ser importada nas mais novas; o que veio depois fica com o valor padrão. Uma cópia de versão mais nova é recusada com "A cópia é de uma versão mais nova. Atualize o app e tente de novo."
- RF-15.10 **Publicação automática:** o merge do PR de release publica a nova versão em produção, depois de a CI passar, com os testes de ponta a ponta no Chrome e no Safari. Assim o aviso de nova versão (RF-15.8) aparece em produção uma vez por release, junto com as Novidades (RNF-10). Cada merge na `main` publica em desenvolvimento após as checagens aplicáveis. A página e a sala do modo online são publicadas juntas em cada ambiente.
- RF-15.11 **Cabeçalhos de segurança:** a página só roda scripts do próprio endereço (Content-Security-Policy), não pode ser aberta dentro de outro site e não envia o endereço visitado a outros sites. As únicas conexões fora da própria página são a sala do modo online (RF-14), no mesmo endereço, e a origem de onde o leitor de QR baixa o seu leitor em navegadores que não têm um próprio. Os cabeçalhos ficam em `public/_headers`.
- RF-15.12 **Uma aba por vez:** os dados do navegador só podem ser usados em uma aba (ou no app instalado na tela inicial) por vez. Outra aba do app mostra "O app está aberto em outra aba" com o botão **Usar aqui**; ao tocar, a aba nova passa a usar o app e a anterior fica pausada, com "O app foi aberto em outra aba" e o mesmo botão para pegar a vez de volta. Se a outra aba não responder (ex.: congelada pelo navegador ou usando dados temporários), a tela orienta a exportar uma cópia se necessário e fechar a aba anterior. A nova abre quando ela fecha. Recarregar a aba que está com o app não mostra o aviso.
- RF-15.13 **Navegador que não deixa salvar:** se o navegador recusar os arquivos dos dados, o app abre com um banco só na memória e mostra na tela inicial "Este navegador não deixou abrir os dados salvos. Nesta aba, tudo some ao fechar ou recarregar a página." **Tentar de novo** abre "Recarregar a página?" com **Recarregar e apagar**, e **Atualizar** abre "Atualizar o app?" com **Atualizar e apagar**. Ambos mostram "Os dados desta aba serão apagados. Para guardá-los, exporte uma cópia antes." O botão **Exportar cópia de segurança** baixa o arquivo no próprio diálogo, inclusive offline. Uma troca de aba ou atualização iniciada em outra aba preserva a página com dados temporários. Importar uma cópia de segurança em modo temporário volta à tela inicial mantendo a cópia na memória. É possível exportar os dados para restaurá-los em um navegador que consiga salvá-los (RF-15.9).
- RF-15.14 **Gravação no Safari:** gravar não trava a página quando o arquivo do banco precisa crescer. Ao abrir os dados, o app pede ao navegador espaço de sobra para os arquivos do banco (4 MB em cada um), porque o Safari só concede espaço novo com a página livre, e as gravações deixam a página esperando. Se uma gravação falhar mesmo assim, a mensagem mostra o motivo original da falha, e não a falha ao desfazer a gravação ("Failed to run the query 'rollback'"). A página espera o banco por no máximo 5 segundos, uma vez só: enquanto ele não responde, as outras consultas falham logo, para o celular não esquentar com esperas seguidas. Quando o banco volta a responder, o app desfaz a gravação que parou no meio e volta a salvar, sem precisar recarregar.

## Regras confirmadas

- 2026-12-31 (Yuiti). O aviso in-app de nova versão dura 4 segundos; há busca manual em Novidades (RF-15.8).

- A cópia de segurança abre em **Ajustes** na web *(decidido em 2026-12-29)*.

Decisões de Yuiti (2026-12-06):
- A versão web serve para conduzir a sessão (o "app do host") no navegador, além do app instalado.

Decisões de Yuiti (2026-12-07):
- A versão web vem antes do modo online (RF-14), porque a página dos convidados é a própria versão web.
- Hospedagem na Cloudflare, como Worker só de arquivos, no subdomínio grátis `auxiliar-jogos.<subdomínio>.workers.dev`. A sala do modo online usa a mesma conta.

Decisões de Yuiti (2026-12-10):
- Várias abas: o app funciona em uma aba por vez, com **Usar aqui** para trazer o app para a aba atual (RF-15.12), em vez de várias abas usando os dados ao mesmo tempo.
- O app não pede armazenamento persistente ao navegador, para não mostrar pergunta de permissão (RF-15.3).
- A cópia de segurança fica só na versão web por enquanto; no app instalado vem depois (RF-15.9).
- O arquivo da cópia é um JSON só com dados, conferido campo por campo ao importar, em vez de uma cópia do banco, que poderia trazer comandos escondidos (RF-15.9.3).

Decisões de Yuiti (2026-12-15):
- Os testes de ponta a ponta rodam no Safari/WebKit em todo PR que mexe no app, em paralelo com o Chrome, e a publicação em produção espera os dois (RF-15.2, RF-15.10).

Decisões de Yuiti (2026-12-23):
- A versão web de produção é publicada só no release, e não a cada merge na `main`, para o aviso de atualizar aparecer uma vez por versão (RF-15.8, RF-15.10).

Decisões de Yuiti (2026-12-24):
- O merge comum na `main` não repete os testes de ponta a ponta, que já rodaram no PR. Eles rodam no PR de release e de novo antes de publicar (RF-15.10).

Decisões de Yuiti (2026-12-28):
- Dev acompanha a `main` em endereço próprio, com identificação DEV no atalho instalado e uma faixa com o commit curto. A faixa abre **Novidades**, que mostra o link para o commit e as notas do próprio build que ainda não entraram no histórico de versões. As notas ficam disponíveis offline junto com o app. Salas, erros, feedback e senhas ficam separados de produção (RF-15.10).

## Plano de entregas

Em ordem de dependência. As etapas 1 e 2 já entregam uma versão web usável; as outras podem ser priorizadas à parte.

1. **Publicar:** gerar a web como página estática (aplicativo de página única), hospedar com os cabeçalhos que o banco SQLite precisa no navegador (COOP `same-origin` e COEP `require-corp`) e publicar a cada release, depois da CI (RF-15.1, RF-15.10).
2. **Compatibilidade:** rodar os testes de ponta a ponta também no Safari (WebKit) e corrigir o que quebrar, incluindo multitoque nos dedos na tela; tela ligada e vibração na web (RF-15.2, RF-15.6).
3. **PWA e offline:** manifesto, ícone, abrir sem internet, aviso de nova versão e aviso no iPhone (RF-15.4, RF-15.5, RF-15.7, RF-15.8).
4. **Proteção dos dados:** cópia de segurança em arquivo (RF-15.9).

## Itens em aberto

1. **Gravação no Safari.** A reserva de espaço (RF-15.14) evita o "Sync operation timeout" quando o arquivo do banco cresce. Falta validar no iPhone, também instalado na Tela de Início e em modo avião, e decidir se as gravações das partidas passam a ser assíncronas, como as migrações da abertura, para não depender da reserva.
2. **Domínio próprio.** Fica no subdomínio grátis por enquanto; um domínio próprio pode substituir depois. A página dos convidados do modo online (RF-14) usa o mesmo endereço.
