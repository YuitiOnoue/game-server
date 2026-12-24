# Dicionário de palavras

> Requisitos: RF-08 · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

Um dicionário de palavras para os jogos falados, com categoria, dica e palavras proibidas. Vem com uma lista inicial em PT-BR e aceita listas próprias.

## RF-08 — Dicionário de palavras
- RF-08.1 **Um dicionário só, para todas as sessões**, aberto pelo botão **"Dicionário"** no fim da aba Ferramentas do menu da sessão (RF-01.13). Cada palavra tem:
  - a **palavra** (obrigatória);
  - uma **categoria** (opcional; sem categoria, aparece em **"Sem categoria"**);
  - uma **dica** (opcional);
  - até **5 palavras proibidas** (opcionais).

  A mesma palavra não se repete na mesma categoria (sem diferenciar maiúsculas e acentos), mas pode estar em duas categorias. Uma categoria digitada com outra grafia usa a grafia da que já existe.
- RF-08.2 **Adicionar várias de uma vez:** em **"Adicionar palavras"**, o usuário escolhe a categoria e cola **uma palavra por linha**, no formato `palavra ; dica ; proibida1, proibida2` (dica e proibidas podem ficar de fora). Antes de salvar, a tela mostra quantas são novas e quantas são repetidas; as repetidas ficam de fora. Se a gravação falhar, a tela avisa e mantém o texto para outra tentativa. Tocar numa palavra abre o editor, com **"Salvar"** e **"Excluir palavra"**. A tela da categoria tem **"Excluir categoria"**, que apaga todas as palavras dela.
- RF-08.3 **Sem repetir na sessão:** a palavra sorteada fica marcada na sessão e não sai de novo. Quando todas as palavras da escolha já saíram, elas voltam a valer, e a tela avisa antes do sorteio.
- RF-08.4 **Lista inicial:** o app já vem com 7 categorias (Animais, Comidas, Objetos, Profissões, Ações para mímica, Lugares e Personagens, usada no [Quem sou eu?](../jogos/quem-sou-eu.md)), todas as palavras com dica e duas ou três palavras proibidas. O usuário pode editar e apagar à vontade. **"Restaurar lista inicial"** devolve as palavras da lista que faltam, sem mexer nas do usuário.
- RF-08.5 **Compartilhar em texto:** **"Compartilhar"** (numa categoria) e **"Compartilhar tudo"** (na lista de categorias) mostram o texto no formato do RF-08.2, com uma linha `# Categoria` antes de cada categoria, e abrem o compartilhamento do celular. No outro aparelho, colar esse texto em "Adicionar palavras" recria as palavras nas mesmas categorias.
- RF-08.6 **Impostor:** a origem da palavra **"Dicionário"** sorteia palavra e dica (IMP-01.11). Só entram palavras com dica, porque a dica é obrigatória no Impostor.
- RF-08.7 **Escolher a categoria em cada jogo:** o seletor **"Categoria"** mostra as categorias com palavras. No Impostor e em Palavras, **"Todas (aleatório)"** é a opção padrão e sorteia entre as palavras elegíveis de todas as categorias. [Quem sou eu?](../jogos/quem-sou-eu.md) oferece apenas categorias individuais. O padrão é **Personagens** ou, se essa categoria estiver ausente, a primeira disponível (QSE-01.3). A escolha fica salva quando o jogo guarda sua configuração.
- RF-08.8 **Utilitário "Palavras":** na aba Ferramentas e como atalho de preset (RF-10.1). Serve para Mímica, palavra proibida e jogos de descrever, sem um jogo próprio. Template T2 ([guia de interface](../../interface.md#t2-ferramenta)): "Sortear palavra" e, depois, o controle de deslizar ficam no rodapé fixo.
  - Em **"De onde vêm as palavras"**, o **Dicionário** é o padrão. Com **"Escritas pelo grupo"**, cada jogador recebe o celular e desliza para escrever em segredo. São três palavras por jogador, configuráveis de uma a dez.
  - Qualquer jogador pode sortear do banco do grupo. Ele é separado por sessão e do banco do Impostor. Cada palavra sai uma vez. Ao esgotar o banco, **"Nova rodada de palavras"** pede novas palavras ao grupo. Os textos aparecem só ao revelar o sorteio.
  - No Dicionário, o usuário escolhe a **"Categoria"** (com "Todas (aleatório)", como no RF-08.7) e liga ou não **"Mostrar palavras proibidas"**. A tela mostra quantas palavras ainda não saíram na sessão (RF-08.3).
  - **"Sortear palavra"** esconde a palavra atrás do cartão **"Segure para ver a palavra"**; só quem vai jogar olha. A palavra aparece **só enquanto o dedo segura o cartão** e some ao soltar. Aparecem a categoria, a palavra e, com a opção ligada, as proibidas. Na web, segurar não abre o menu do navegador nem seleciona o texto. Com leitor de tela, o toque duplo alterna entre mostrar e esconder, e o cartão lê a categoria, a palavra e as proibidas.
  - **"Deslize para a próxima palavra"** sorteia outra (escondida): é preciso arrastar a alça da esquerda para a direita até o fim, como no Impostor, e um toque sem querer não descarta a palavra em jogo. Com leitor de tela, o toque duplo sorteia a próxima; na web, o controle recebe foco, Enter ou Espaço sorteiam (tecla segurada conta uma vez) e o toque duplo do leitor de tela também. Na web, arrastar não seleciona texto nem abre o menu do navegador. Vale também quando a Palavras abre como atalho da partida. **"Mudar categoria"** volta para as opções.
  - O sorteio é secreto: não entra no histórico de jogadas.
- RF-08.9 **QR code de uma categoria:** o botão **"QR code"** da categoria mostra um QR code com o mesmo texto do "Compartilhar" (RF-08.5). No outro aparelho, **"Ler QR code"** em "Adicionar palavras" abre a câmera e cola o texto lido, para conferir a prévia e salvar. Funciona sem rede, com a ressalva de leitura na web descrita em [RF-15.5](versao-web.md).
  - Só para categorias pequenas: até 1.400 bytes de texto (cerca de 30 palavras com dica e proibidas). Acima disso, a tela avisa e sugere o "Compartilhar".
  - Um QR code que não é de uma categoria mostra um aviso e a câmera continua lendo.
- RF-08.10 **Local secreto:** a lista de lugares do jogo é a categoria "Lugares" do dicionário.
- RF-08.11 **"De onde vêm as palavras" igual em todo lugar:** Palavras, Impostor (IMP-01.1), Palavra proibida (PRO-01.2) e Quem sou eu? (QSE-01.2) usam a mesma escolha, na mesma ordem: **"Dicionário"** e **"Escritas pelo grupo"**. Só o Impostor tem também **"Mestre"**, e no Quem sou eu? o texto fala em personagens. Cada jogo guarda as próprias palavras do grupo.

## Regras confirmadas

- 2026-12-06: dicionário global, uma categoria por palavra, colagem com prévia, compartilhamento em texto, lista inicial com restauração, Impostor com origem "Dicionário", Local secreto com a categoria "Lugares" e utilitário "Palavras" para Mímica e palavra proibida. A lista inicial e as opções de compartilhamento seguem RF-08.4, RF-08.5 e RF-08.9.
- 2026-12-06: cada jogo escolhe a categoria, com a opção "Todas (aleatório)" (RF-08.7).
- 2026-12-08: no utilitário Palavras, a palavra aparece só enquanto o dedo segura o cartão, em vez de abrir com um toque (RF-08.8).
- 2026-12-15 (Yuiti): em Palavras, o grupo pode escrever seu próprio banco secreto, separado do Impostor (RF-08.8).
- 2026-12-15: no utilitário Palavras, só "Próxima palavra" vira controle de deslizar (da esquerda para a direita, como no Impostor); o primeiro "Sortear palavra" continua botão (RF-08.8).
- 2026-12-23 (Yuiti): toda palavra da lista inicial tem dica e palavras proibidas; quem já usa o app recebe as que faltavam, sem perder o que editou (RF-08.4).
- 2026-12-23 (Yuiti): a escolha de onde vêm as palavras é a mesma em todos os jogos (RF-08.11). O sorteio (Palavras) e a edição (Dicionário) continuam em telas separadas.
