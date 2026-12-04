# Requisitos — Auxiliar de Jogos em Grupo

A especificação está dividida em três partes:

- **[geral.md](geral.md):** visão, modos de operação, conceitos, requisitos não funcionais (RNF), stack, roadmap em fases, mapa de navegação e itens em aberto que valem para o app todo. Comece por aqui.
- **[funcionalidades/](funcionalidades/):** um arquivo por utilitário genérico, com os requisitos funcionais (RF), as regras confirmadas e os itens em aberto dele.
- **[jogos/](jogos/):** jogos específicos com regras próprias, que reaproveitam os utilitários (ver [jogos/README.md](jogos/README.md)).

## Como numerar

1. **Os IDs não mudam.** RF-01 a RF-11 mantêm os números originais, porque commits, testes e comentários no código citam esses números.
2. **Funcionalidade nova** recebe o próximo RF livre (hoje, **RF-12**) e é registrada na tabela abaixo no mesmo PR que cria o arquivo dela.
3. **Sub-itens** seguem o padrão RF-xx.y (e RF-xx.y.z quando precisar).
4. **RNF** ficam só em [geral.md](geral.md#5-requisitos-não-funcionais). Um RNF novo recebe o próximo número global (hoje, **RNF-09**).
5. **Jogos específicos** usam um prefixo próprio de 3 letras (ex.: IMP-01 para o Impostor) e citam os RF que reaproveitam.

## Modelo de arquivo de funcionalidade

```markdown
# <Nome da funcionalidade>

> Fase: **N** · Status: **...** · Requisitos: RF-xx
> Parte dos [requisitos do app](../README.md). Visão, RNF e roadmap: [geral.md](../geral.md).

<Objetivo em uma ou duas frases.>

## RF-xx — <Nome> · Fase N
- RF-xx.1 ...

## Regras confirmadas      (decisões tomadas na implementação, com data)
## Fluxo de telas          (se houver)
## Itens em aberto         (se houver)
```

## Registro de IDs

| ID | Funcionalidade | Arquivo | Fase |
|---|---|---|---|
| RF-01 | Sessão e jogadores | [sessao-e-jogadores.md](funcionalidades/sessao-e-jogadores.md) | 1 (RF-01.3 e RF-01.8: 2) |
| RF-02 | Divisão de times | [times.md](funcionalidades/times.md) | 1 (RF-02.10: 2; RF-02.3: 4) |
| RF-03 | Ordem e controle de turnos | [partida.md](funcionalidades/partida.md) | 2 |
| RF-04 | Timer | [timer.md](funcionalidades/timer.md) | 5 |
| RF-05 | Placar e pontuação | [partida.md](funcionalidades/partida.md) | 2 |
| RF-06 | Sorteios e aleatoriedade (dados, moeda, roleta) | [dados-e-sorteios.md](funcionalidades/dados-e-sorteios.md) | 1 e 5 |
| RF-07 | Funções secretas | [funcoes-secretas.md](funcionalidades/funcoes-secretas.md) | 6 |
| RF-08 | Banco de palavras/cartas | [palavras.md](funcionalidades/palavras.md) | 6 |
| RF-09 | Histórico de partidas | [historico.md](funcionalidades/historico.md) | 6 |
| RF-10 | Presets / jogos configurados | [presets.md](funcionalidades/presets.md) | 4 |
| RF-11 | Desfazer | [partida.md](funcionalidades/partida.md) | 2 |
| IMP-01 a IMP-09 | Jogo Impostor | [impostor.md](jogos/impostor.md) | 3 |
| RNF-01 a RNF-08 | Requisitos não funcionais | [geral.md](geral.md#5-requisitos-não-funcionais) | — |

**Prefixos de jogos específicos:** IMP (Impostor, [jogos/impostor.md](jogos/impostor.md)).
