# Jogos específicos

Cada jogo com regras próprias ganha um arquivo aqui (ex.: `impostor.md`). O jogo usa os utilitários genéricos de [`../funcionalidades/`](../funcionalidades/) e documenta só o que é dele.

**Numeração:** cada jogo tem um prefixo próprio de 3 letras, registrado no [índice](../README.md#registro-de-ids) (ex.: IMP-01, IMP-02… para o Impostor). Quando uma regra reaproveita um utilitário, ela cita o RF dele (ex.: "usa RF-07 para distribuir as funções").

**Modelo:**

```markdown
# <Nome do jogo>

> Prefixo: XXX · Fase e status: [registro de IDs](../README.md#registro-de-ids)
> Utilitários usados: RF-xx, RF-yy

## Resumo do jogo
## Requisitos         (XXX-01, XXX-02…)
## Fluxo de telas
## Regras confirmadas
## Itens em aberto
```
