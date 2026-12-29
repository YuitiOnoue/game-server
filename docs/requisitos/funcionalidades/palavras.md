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
- RF-08.4 **Lista inicial:** o app já vem com 8 categorias com 100 palavras cada (Animais, Comidas, Objetos, Profissões, Ações para mímica, Lugares, Filmes e séries e Personagens, usada no [Quem sou eu?](../jogos/quem-sou-eu.md)), todas as palavras com uma dica indireta e cinco palavras proibidas distintas. O usuário pode editar e apagar à vontade. **"Restaurar lista inicial"** devolve as palavras da lista que faltam, sem mexer nas do usuário.
- RF-08.5 **Compartilhar em texto:** **"Compartilhar"** (numa categoria) e **"Compartilhar tudo"** (na lista de categorias) mostram o texto no formato do RF-08.2, com uma linha `# Categoria` antes de cada categoria, e abrem o compartilhamento do celular. No outro aparelho, colar esse texto em "Adicionar palavras" recria as palavras nas mesmas categorias.
- RF-08.6 **Impostor:** a origem da palavra **"Dicionário"** sorteia palavra e dica (IMP-01.11). Só entram palavras com dica, porque a dica é obrigatória no Impostor.
- RF-08.7 **Escolher a categoria em cada jogo:** o seletor **"Categoria"** mostra as categorias com palavras. No Impostor e em Palavras, **"Todas (aleatório)"** é a opção padrão e sorteia entre as palavras elegíveis de todas as categorias. [Quem sou eu?](../jogos/quem-sou-eu.md) oferece apenas categorias individuais. O padrão é **Personagens** ou, se essa categoria estiver ausente, a primeira disponível (QSE-01.3). A escolha fica salva quando o jogo guarda sua configuração.
- RF-08.8 **Utilitário "Palavras":** na aba Ferramentas e como atalho de preset (RF-10.1). Serve para Mímica, palavra proibida e jogos de descrever num celular só. Template T2 ([guia de interface](../../interface.md#t2-ferramenta)): "Sortear palavra" e, depois, o controle de deslizar ficam no rodapé fixo. Em tela baixa ou deitada, o cartão encolhe para a palavra e as proibidas caberem sem rolar *(2026-12-24)*.
  - Em **"De onde vêm as palavras"**, o **Dicionário** é o padrão. Com **"Escritas pelo grupo"**, cada jogador recebe o celular e desliza para escrever em segredo. São três palavras por jogador, configuráveis de uma a dez.
  - Qualquer jogador pode sortear do banco do grupo. Ele é separado por sessão e do banco do Impostor. Cada palavra sai uma vez. Ao esgotar o banco, **"Nova rodada de palavras"** pede novas palavras ao grupo. Os textos aparecem só ao revelar o sorteio.
  - No Dicionário, o usuário escolhe a **"Categoria"** (com "Todas (aleatório)", como no RF-08.7) e liga ou não **"Mostrar palavras proibidas"**. A tela mostra quantas palavras ainda não saíram na sessão (RF-08.3).
  - **"Sortear palavra"** esconde a palavra atrás do cartão **"Segure para ver a palavra"**; só quem vai jogar olha. A palavra aparece **só enquanto o dedo segura o cartão** e some ao soltar. Aparecem a categoria, a palavra e, com a opção ligada, as proibidas. Na web, segurar não abre o menu do navegador nem seleciona o texto. Com leitor de tela, o toque duplo alterna entre mostrar e esconder, e o cartão lê a categoria, a palavra e as proibidas.
  - **"Deslize para a próxima palavra"** sorteia outra (escondida): é preciso arrastar a alça da esquerda para a direita até o fim, como no Impostor, e um toque sem querer não descarta a palavra em jogo. Com leitor de tela, o toque duplo sorteia a próxima; na web, o controle recebe foco, Enter ou Espaço sorteiam (tecla segurada conta uma vez) e o toque duplo do leitor de tela também. Na web, arrastar não seleciona texto nem abre o menu do navegador. Vale também quando a Palavras abre como atalho da partida. **"Mudar categoria"** volta para as opções.
  - O sorteio é secreto: não entra no histórico de jogadas.
- RF-08.9 **QR code de uma categoria:** o botão **"QR code"** da categoria mostra um QR code com o mesmo texto do "Compartilhar" (RF-08.5). No outro aparelho, **"Ler QR code"** em "Adicionar palavras" abre a câmera e cola o texto lido, para conferir a prévia e salvar. Funciona sem rede, com a ressalva de leitura na web descrita em [RF-15.5](versao-web.md).
  - Só para categorias pequenas: até 1.400 bytes de texto (as categorias iniciais completas ultrapassam esse limite). Acima disso, a tela avisa e sugere o "Compartilhar".
  - Um QR code que não é de uma categoria mostra um aviso e a câmera continua lendo.
- RF-08.10 **Local secreto:** a lista de lugares do jogo é a categoria "Lugares" do dicionário.
- RF-08.11 **"De onde vêm as palavras" igual em todo lugar:** Palavras, Impostor (IMP-01.1), Palavra proibida (PRO-01.2), Mímica (MIM-01.2) e Quem sou eu? (QSE-01.2) usam a mesma escolha, na mesma ordem: **"Dicionário"** e **"Escritas pelo grupo"**. Só o Impostor tem também **"Mestre"**, e no Quem sou eu? o texto fala em personagens. Cada jogo guarda as próprias palavras do grupo.
- RF-08.12 **Palavras no modo online:** com a [sala online](modo-online.md) aberta, o host continua com as opções (origem, categoria e "Mostrar palavras proibidas") e escolhe **"De quem é a vez"**. Aberta como atalho da partida, a tela já marca quem está na vez dela.
  - **No próprio celular:** a palavra vai só para o aparelho de quem está na vez (RF-14.8), que segura para ver e desliza para sortear a próxima, sem o host. Os outros aparelhos mostram de quem é a palavra ou, com uma partida aberta na tela do host, o placar dela.
  - **No celular do host:** ele vê com quem está a palavra e quantas faltam, nunca a palavra dos outros. **"Passar a vez"** encerra a vez e sugere o próximo jogador.
  - **Sem aparelho (RF-14.5):** a palavra do host e a de quem não está conectado aparecem no celular do host, no cartão do RF-08.8. Se a pessoa cair no meio da vez, **"Mostrar neste celular"** traz a palavra.
  - **Escritas pelo grupo:** todos escrevem ao mesmo tempo, cada um no próprio aparelho. O host escreve no dele, que depois passa por quem não tem aparelho e então mostra quantos já escreveram e quem falta. Se alguém caiu, **"Escrever neste celular"** passa este celular por todos os que faltam. Na última palavra do banco, o aparelho avisa que o host pode pedir uma nova rodada.
  - **A vez continua** com a pessoa enquanto o host usa outras telas, como a partida ou o Timer, e depois de o host recarregar (RF-14.9).
  - **Um jogo online por vez (FRA-01.4):** Palavras cede a sala. Quando o Impostor, Quem sou eu?, Adivinhe a frase, Meu top 5, Stop, Palavra proibida ou Mímica começa na sala, a vez acaba, e até o fim do jogo Palavras funciona só no celular do host. Um jogo começado pela Partida offline não conta (RF-14.16). Com Funções secretas distribuídas, a palavra aparece no aparelho de quem está na vez, e a função dele volta quando a vez passa. A Campainha ocupa os aparelhos enquanto está em "Cada um no seu celular", e a palavra volta depois.

## Regras confirmadas

- 2026-12-29 (Yuiti) decidiu ampliar a lista inicial com palavras conhecidas e incluir Filmes e séries (RF-08.4).

- 2026-12-06: dicionário global, uma categoria por palavra, colagem com prévia, compartilhamento em texto, lista inicial com restauração, Impostor com origem "Dicionário", Local secreto com a categoria "Lugares" e utilitário "Palavras" para Mímica e palavra proibida. A lista inicial e as opções de compartilhamento seguem RF-08.4, RF-08.5 e RF-08.9.
- 2026-12-06: cada jogo escolhe a categoria, com a opção "Todas (aleatório)" (RF-08.7).
- 2026-12-08: no utilitário Palavras, a palavra aparece só enquanto o dedo segura o cartão, em vez de abrir com um toque (RF-08.8).
- 2026-12-15 (Yuiti): em Palavras, o grupo pode escrever seu próprio banco secreto, separado do Impostor (RF-08.8).
- 2026-12-15: no utilitário Palavras, só "Próxima palavra" vira controle de deslizar (da esquerda para a direita, como no Impostor); o primeiro "Sortear palavra" continua botão (RF-08.8).
- 2026-12-23 (Yuiti): toda palavra da lista inicial tem dica e palavras proibidas; quem já usa o app recebe as que faltavam, sem perder o que editou (RF-08.4).
- 2026-12-23 (Yuiti): a escolha de onde vêm as palavras é a mesma em todos os jogos (RF-08.11). O sorteio (Palavras) e a edição (Dicionário) continuam em telas separadas.

## Itens em aberto

1. Confirmar com o Yuiti as escolhas do modo online (RF-08.12): os outros aparelhos mostram de quem é a palavra; "Passar a vez" sugere o próximo da lista; e Palavras cede a sala a qualquer jogo online.
