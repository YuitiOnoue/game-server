# Requisitos — Auxiliar de Jogos em Grupo

A especificação está dividida em três partes:

- **[geral.md](geral.md):** visão, modos de operação, conceitos, requisitos não funcionais (RNF), stack, roadmap em fases, mapa de navegação e itens em aberto que valem para o app todo. Comece por aqui.
- **[funcionalidades/](funcionalidades/):** um arquivo por utilitário genérico, com os requisitos funcionais (RF), as regras confirmadas e os itens em aberto dele.
- **[jogos/](jogos/):** jogos específicos com regras próprias, que reaproveitam os utilitários (ver [jogos/README.md](jogos/README.md)).

## Onde fica cada informação

Cada informação tem **um lugar só**. Os outros docs apontam para ele, sem copiar.

| Informação | Lugar |
|---|---|
| Fase e status de cada requisito | [Registro de IDs](#registro-de-ids), abaixo |
| Status de cada fase e o que ela entrega | [Roadmap em geral.md](geral.md#7-roadmap-em-fases) |
| Texto do requisito, regras confirmadas, fluxo de telas e itens em aberto | Arquivo da funcionalidade ou do jogo |
| Como rodar, testar e fazer build | [README do projeto](../../README.md) |
| Convenções de código e de documentação | [AGENTS.md](../../AGENTS.md) |
| Templates de tela, botões, ícones, diálogos e textos da interface | [Guia de interface](../interface.md) |
| Plano do modo online sem o host ativo, ainda não implementado | [Planejamento do host na nuvem](../planejamento-host-na-nuvem.md) |

O histórico (o que mudou e quando) fica no git e nos PRs, não nos docs. Uma decisão tomada com o Yuiti pode levar a data entre parênteses, na regra que ela criou.

## Como numerar

1. **Os IDs não mudam.** Commits, testes e comentários no código citam esses números. Um requisito descartado fica no registro com o status **Descartado**.
2. **Funcionalidade nova** recebe o maior RF do registro + 1 e entra no registro **no mesmo PR** que cria o arquivo dela. Se dois PRs em paralelo pegarem o mesmo número, o segundo a entrar na `main` vai ter conflito nesta tabela: renumere o seu.
3. **Sub-itens** seguem o padrão RF-xx.y (e RF-xx.y.z quando precisar).
4. **RNF** ficam só em [geral.md](geral.md#5-requisitos-não-funcionais), com numeração global.
5. **Jogos específicos** usam um prefixo próprio de 3 letras (ex.: IMP-01 para o Impostor) e citam os RF que reaproveitam.

`npm run check:docs` confere links, IDs duplicados, IDs citados no código que não existem nos docs e arquivos fora do registro. A CI roda essa checagem em todo PR.

## Modelo de arquivo de funcionalidade

```markdown
# <Nome da funcionalidade>

> Requisitos: RF-xx · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

<Objetivo em uma ou duas frases.>

## RF-xx — <Nome>
- RF-xx.1 ...

## Regras confirmadas      (decisões tomadas na implementação)
## Fluxo de telas          (se houver)
## Itens em aberto         (se houver)
```

A checagem valida o arquivo de origem em cada linha do registro e recusa linhas explícitas duplicadas. Uma faixa pode ter linhas individuais para detalhar o status. Referências no código são verificadas em `src/`, `e2e/`, `worker/` e `scripts/web/`.

## Registro de IDs

Status possíveis: **Planejado**, **Em desenvolvimento**, **Implementado (em validação)** (falta testar no celular), **Concluído** e **Descartado**. Um sub-item ganha linha própria quando a fase ou o status dele é diferente do requisito.

| ID | Funcionalidade | Arquivo | Fase | Status |
|---|---|---|---|---|
| RF-01 | Sessão e jogadores | [sessao-e-jogadores.md](funcionalidades/sessao-e-jogadores.md) | 1 | Implementado (em validação) |
| RF-01.3 | Partidas dentro da sessão | [sessao-e-jogadores.md](funcionalidades/sessao-e-jogadores.md) | 2 | Implementado (em validação) |
| RF-01.8 | Resumo ao encerrar a sessão | [sessao-e-jogadores.md](funcionalidades/sessao-e-jogadores.md) | 2 | Implementado (em validação) |
| RF-01.12 | Ordenar jogadores | [sessao-e-jogadores.md](funcionalidades/sessao-e-jogadores.md) | 2 | Implementado (em validação) |
| RF-01.13 | Menu da sessão em abas | [sessao-e-jogadores.md](funcionalidades/sessao-e-jogadores.md) | 4 | Implementado (em validação) |
| RF-01.14 | Sair da sessão | [sessao-e-jogadores.md](funcionalidades/sessao-e-jogadores.md) | 4 | Implementado (em validação) |
| RF-01.15 | Identificação por cor na sessão | [sessao-e-jogadores.md](funcionalidades/sessao-e-jogadores.md) | 1 | Implementado (em validação) |
| RF-02 | Divisão de times | [times.md](funcionalidades/times.md) | 1 | Implementado (em validação) |
| RF-02.3 | Modo ranqueado | [times.md](funcionalidades/times.md) | 5 | Implementado (em validação) |
| RF-02.3.5 | Ranqueado por níveis | [times.md](funcionalidades/times.md) | — | Implementado (em validação) |
| RF-02.10 | Resultado de jogo fora do app | [times.md](funcionalidades/times.md) | 2 | Implementado (em validação) |
| RF-02.11 | Times no modo online | [times.md](funcionalidades/times.md) | 8 | Implementado (em validação) |
| RF-03 | Ordem e controle de turnos | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-03.9 | Exibição da ordem dos turnos | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-03.10 | Fechar a rodada na última vez | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-04 | Timer | [timer.md](funcionalidades/timer.md) | 4 | Implementado (em validação) |
| RF-04.15 | Timer por turno espera "Começar" | [timer.md](funcionalidades/timer.md) | 4 | Implementado (em validação) |
| RF-04.16 | Timer por time | [timer.md](funcionalidades/timer.md) | 4 | Implementado (em validação) |
| RF-05 | Placar e pontuação | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-05.9 | Colocação final | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-05.10 | Evolução do placar | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-05.11 | Encerrar sem vencedor | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-05.12 | Acertou ao passar a vez | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-05.13 | Alterar pontuação ao fechar rodada | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-05.14 | Identificação por cor no placar | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-05.15 | Placar legível de longe | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-06 | Sorteios e aleatoriedade (dados, moeda, roleta) | [dados-e-sorteios.md](funcionalidades/dados-e-sorteios.md) | 1 | Implementado (em validação) |
| RF-06.1 | Sorteio de quem começa | [dados-e-sorteios.md](funcionalidades/dados-e-sorteios.md) | 4 | Implementado (em validação) |
| RF-06.3 | Roleta | [dados-e-sorteios.md](funcionalidades/dados-e-sorteios.md) | 4 | Implementado (em validação) |
| RF-06.4 | Sorteio com ou sem reposição | [dados-e-sorteios.md](funcionalidades/dados-e-sorteios.md) | 4 | Implementado (em validação) |
| RF-06.13 | Sortear número de x a y | [dados-e-sorteios.md](funcionalidades/dados-e-sorteios.md) | 4 | Implementado (em validação) |
| RF-06.14 | Sortear letra de A a Z | [dados-e-sorteios.md](funcionalidades/dados-e-sorteios.md) | 4 | Implementado (em validação) |
| RF-06.15 | Dados no modo online | [dados-e-sorteios.md](funcionalidades/dados-e-sorteios.md) | 8 | Implementado (em validação) |
| RF-06.16 | Roleta no modo online | [dados-e-sorteios.md](funcionalidades/dados-e-sorteios.md) | 8 | Implementado (em validação) |
| RF-06.17 | Pedir a um jogador que role ou gire | [dados-e-sorteios.md](funcionalidades/dados-e-sorteios.md) | 8 | Implementado (em validação) |
| RF-07 | Funções secretas | [funcoes-secretas.md](funcionalidades/funcoes-secretas.md) | — | Implementado (em validação) |
| RF-08 | Dicionário de palavras | [palavras.md](funcionalidades/palavras.md) | 6 | Implementado (em validação) |
| RF-08.8 | Utilitário "Palavras" (dicionário e banco do grupo) | [palavras.md](funcionalidades/palavras.md) | 6 | Implementado (em validação) |
| RF-08.9 | QR code de uma categoria | [palavras.md](funcionalidades/palavras.md) | 6 | Implementado (em validação) |
| RF-08.10 | Local secreto usa a categoria "Lugares" | [palavras.md](funcionalidades/palavras.md) | 6 | Implementado (em validação) |
| RF-08.11 | Mesma escolha "De onde vêm as palavras" nos jogos | [palavras.md](funcionalidades/palavras.md) | 6 | Implementado (em validação) |
| RF-08.12 | Palavras no modo online | [palavras.md](funcionalidades/palavras.md) | 8 | Implementado (em validação) |
| RF-09 | Histórico de partidas | [historico.md](funcionalidades/historico.md) | 6 | Implementado (em validação) |
| RF-10 | Presets / jogos configurados | [presets.md](funcionalidades/presets.md) | 5 | Implementado (em validação) |
| RF-10.15 | Abrir no último jogo da sessão | [presets.md](funcionalidades/presets.md) | 8 | Implementado (em validação) |
| RF-10.16 | Resumo das regras e última configuração da Partida livre | [presets.md](funcionalidades/presets.md) | 8 | Implementado (em validação) |
| RF-11 | Desfazer | [partida.md](funcionalidades/partida.md) | 2 | Implementado (em validação) |
| RF-12 | Contadores | [contadores.md](funcionalidades/contadores.md) | 4 | Implementado (em validação) |
| RF-12.10 | Atalho para sortear no contador por time | [contadores.md](funcionalidades/contadores.md) | 4 | Implementado (em validação) |
| RF-12.11 | Digitar o valor do contador | [contadores.md](funcionalidades/contadores.md) | 4 | Implementado (em validação) |
| RF-13 | Dedos na tela | [dedos-na-tela.md](funcionalidades/dedos-na-tela.md) | 4 | Implementado (em validação) |
| RF-13.10 | Dedos na tela sem zoom na web | [dedos-na-tela.md](funcionalidades/dedos-na-tela.md) | 7 | Implementado (em validação) |
| RF-14 | Modo online | [modo-online.md](funcionalidades/modo-online.md) | 8 | Concluído |
| RF-14.4 | Entrada e saída do convidado | [modo-online.md](funcionalidades/modo-online.md) | 8 | Implementado (em validação) |
| RF-14.14 | Telas e placares do convidado | [modo-online.md](funcionalidades/modo-online.md) | 8 | Implementado (em validação) |
| RF-14.15 | Passar o host | [modo-online.md](funcionalidades/modo-online.md) | 8 | Implementado (em validação) |
| RF-14.16 | Partida offline e Partida online | [modo-online.md](funcionalidades/modo-online.md) | 8 | Implementado (em validação) |
| RF-14.17 | Jogo escolhido e "Como se joga" no convidado | [modo-online.md](funcionalidades/modo-online.md) | 8 | Implementado (em validação) |
| RF-14.18 | Página do convidado desatualizada | [modo-online.md](funcionalidades/modo-online.md) | 8 | Implementado (em validação) |
| RF-15 | Versão web | [versao-web.md](funcionalidades/versao-web.md) | 7 | Em desenvolvimento |
| RF-15.1 | Página publicada | [versao-web.md](funcionalidades/versao-web.md) | 7 | Concluído |
| RF-15.4 | Instalar na tela inicial (PWA) | [versao-web.md](funcionalidades/versao-web.md) | 7 | Concluído |
| RF-15.5 | Offline | [versao-web.md](funcionalidades/versao-web.md) | 7 | Concluído |
| RF-15.6 | Recursos do aparelho | [versao-web.md](funcionalidades/versao-web.md) | 7 | Implementado (em validação) |
| RF-15.7 | Aviso no iPhone | [versao-web.md](funcionalidades/versao-web.md) | 7 | Implementado (em validação) |
| RF-15.8 | Nova versão | [versao-web.md](funcionalidades/versao-web.md) | 7 | Implementado (em validação) |
| RF-15.9 | Cópia de segurança (só na web) | [versao-web.md](funcionalidades/versao-web.md) | 7 | Implementado (em validação) |
| RF-15.10 | Publicação automática e identificação do build de DEV | [versao-web.md](funcionalidades/versao-web.md) | 7 | Concluído |
| RF-15.11 | Cabeçalhos de segurança | [versao-web.md](funcionalidades/versao-web.md) | 7 | Implementado (em validação) |
| RF-15.12 | Uma aba por vez | [versao-web.md](funcionalidades/versao-web.md) | 7 | Implementado (em validação) |
| RF-15.13 | Navegador que não deixa salvar | [versao-web.md](funcionalidades/versao-web.md) | 7 | Implementado (em validação) |
| RF-15.14 | Gravação no Safari | [versao-web.md](funcionalidades/versao-web.md) | 7 | Implementado (em validação) |
| RF-16 | Sorteio de personagens | [personagens.md](funcionalidades/personagens.md) | — | Implementado (em validação) |
| RF-16.8 | Personagens no modo online | [personagens.md](funcionalidades/personagens.md) | 8 | Implementado (em validação) |
| RF-17 | Campainha offline | [campainha.md](funcionalidades/campainha.md) | 4 | Implementado (em validação) |
| RF-18 | Perfis de jogador | [perfis.md](funcionalidades/perfis.md) | — | Implementado (em validação) |
| RF-18.6 | Estatísticas por jogador | [perfis.md](funcionalidades/perfis.md) | — | Implementado (em validação) |
| RF-18.7 | Juntar perfis | [perfis.md](funcionalidades/perfis.md) | — | Implementado (em validação) |
| RF-19 | Campainha online | [campainha.md](funcionalidades/campainha.md) | 8 | Implementado (em validação) |
| RF-20 | Enviar feedback | [feedback.md](funcionalidades/feedback.md) | — | Implementado (em validação) |
| RF-21 | Componentes da mesa | [mesa.md](funcionalidades/mesa.md) | 9 | Implementado (em validação) |
| IMP-01 a IMP-09 | Jogo Impostor | [impostor.md](jogos/impostor.md) | 3 | Concluído |
| IMP-01.10 | Duração do jogo (Dinâmica) | [impostor.md](jogos/impostor.md) | 3 | Implementado (em validação) |
| IMP-01.13 | Impostor: Jogar de novo | [impostor.md](jogos/impostor.md) | 3 | Implementado (em validação) |
| IMP-10 | Impostor no modo online | [impostor.md](jogos/impostor.md) | 8 | Concluído |
| IMP-10.5 | Espera e saída do convidado | [impostor.md](jogos/impostor.md) | 8 | Implementado (em validação) |
| IMP-10.6 | Rodada e timer no aparelho do convidado | [impostor.md](jogos/impostor.md) | 8 | Implementado (em validação) |
| IMP-10.7 | Eliminação e resultado no aparelho do convidado | [impostor.md](jogos/impostor.md) | 8 | Implementado (em validação) |
| IMP-10.8 | Palpite no aparelho do impostor | [impostor.md](jogos/impostor.md) | 8 | Implementado (em validação) |
| IMP-10.9 | Rever o papel no próprio celular | [impostor.md](jogos/impostor.md) | 8 | Implementado (em validação) |
| LOC-01 a LOC-08 | Jogo Local secreto separado | [local-secreto.md](jogos/local-secreto.md) | 6 | Descartado |
| LOC-09 | Preset "Local secreto" do Impostor | [local-secreto.md](jogos/local-secreto.md) | 6 | Implementado (em validação) |
| STP-01 a STP-04 | Jogo Stop | [stop.md](jogos/stop.md) | — | Implementado (em validação) |
| STP-05 | Stop no modo online | [stop.md](jogos/stop.md) | 8 | Implementado (em validação) |
| TOP-01 a TOP-05 | Jogo Meu top 5 | [meu-top-5.md](jogos/meu-top-5.md) | 8 | Implementado (em validação) |
| FOD-01 a FOD-06 | Jogo Fodinha | [fodinha.md](jogos/fodinha.md) | 6 | Implementado (em validação) |
| QSE-01 a QSE-06 | Jogo Quem sou eu? | [quem-sou-eu.md](jogos/quem-sou-eu.md) | 6 | Implementado (em validação) |
| QSE-07 | Quem sou eu? no modo online | [quem-sou-eu.md](jogos/quem-sou-eu.md) | 8 | Implementado (em validação) |
| PRO-01 a PRO-05 | Jogo Palavra proibida | [palavra-proibida.md](jogos/palavra-proibida.md) | — | Implementado (em validação) |
| PRO-06 | Palavra proibida no modo online | [palavra-proibida.md](jogos/palavra-proibida.md) | 8 | Implementado (em validação) |
| PRO-07 | Palavra proibida sem times | [palavra-proibida.md](jogos/palavra-proibida.md) | 8 | Implementado (em validação) |
| MIM-01 a MIM-05 | Jogo Mímica (online) | [mimica.md](jogos/mimica.md) | 8 | Implementado (em validação) |
| MIM-06 | Mímica sem times | [mimica.md](jogos/mimica.md) | 8 | Implementado (em validação) |
| FRA-01 a FRA-04 | Jogo Adivinhe a frase | [adivinhe-a-frase.md](jogos/adivinhe-a-frase.md) | 8 | Implementado (em validação) |
| FRA-05 | Pérolas da partida (Adivinhe a frase) | [adivinhe-a-frase.md](jogos/adivinhe-a-frase.md) | 8 | Implementado (em validação) |
| ORD-01 a ORD-04 | Jogo Ordem Secreta | [ordem-secreta.md](jogos/ordem-secreta.md) | — | Implementado (em validação) |
| ORD-05 | Ordem Secreta no modo online | [ordem-secreta.md](jogos/ordem-secreta.md) | 8 | Implementado (em validação) |
| QMP-01 a QMP-05 | Jogo Quem é mais provável? (online) | [quem-e-mais-provavel.md](jogos/quem-e-mais-provavel.md) | 8 | Implementado (em validação) |
| RNF-01 a RNF-13 | Requisitos não funcionais | [geral.md](geral.md#5-requisitos-não-funcionais) | — | — |
| RNF-07 | Tela ligada (wake lock) | [geral.md](geral.md#5-requisitos-não-funcionais) | 2 | Implementado (em validação) |
| RNF-09 | Versão visível na tela inicial | [geral.md](geral.md#5-requisitos-não-funcionais) | — | Implementado (em validação) |
| RNF-10 | Novidades da versão | [geral.md](geral.md#5-requisitos-não-funcionais) | — | Implementado (em validação) |
| RNF-11 | Identidade visual e tema | [geral.md](geral.md#5-requisitos-não-funcionais) | — | Implementado (em validação) |
| RNF-12 | App parado não trabalha sem motivo | [geral.md](geral.md#5-requisitos-não-funcionais) | — | Implementado (em validação) |
| RNF-13 | Registro de erros | [geral.md](geral.md#5-requisitos-não-funcionais) | — | Implementado (em validação) |

**Prefixos de jogos específicos:** IMP (Impostor, [jogos/impostor.md](jogos/impostor.md)), LOC (Local secreto, [jogos/local-secreto.md](jogos/local-secreto.md)), STP (Stop, [jogos/stop.md](jogos/stop.md)), FOD (Fodinha, [jogos/fodinha.md](jogos/fodinha.md)), TOP (Meu top 5, [jogos/meu-top-5.md](jogos/meu-top-5.md)), QSE (Quem sou eu?, [jogos/quem-sou-eu.md](jogos/quem-sou-eu.md)), PRO (Palavra proibida, [jogos/palavra-proibida.md](jogos/palavra-proibida.md)), MIM (Mímica, [jogos/mimica.md](jogos/mimica.md)), FRA (Adivinhe a frase, [jogos/adivinhe-a-frase.md](jogos/adivinhe-a-frase.md)), ORD (Ordem Secreta, [jogos/ordem-secreta.md](jogos/ordem-secreta.md)), QMP (Quem é mais provável?, [jogos/quem-e-mais-provavel.md](jogos/quem-e-mais-provavel.md)).
