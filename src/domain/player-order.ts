/**
 * Ordenar os jogadores da sessão (docs/requisitos/funcionalidades/sessao-e-jogadores.md, RF-01.12).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */
import { competitorPlayers, type MatchState } from './match';
import { matchPlacement } from './placement';
import { shuffle, type Random } from './random';
import type { PlayerId } from './teams';

export type PlayerSort = 'placement' | 'alphabetical' | 'random' | 'added';

export const PLAYER_SORTS: readonly { value: PlayerSort; label: string }[] = [
  { value: 'placement', label: 'Por colocação' },
  { value: 'alphabetical', label: 'Alfabética' },
  { value: 'random', label: 'Aleatória' },
  { value: 'added', label: 'Por cadastro' },
];

/**
 * Posição de cada jogador numa partida encerrada (1 = primeiro). Numa partida por
 * time, cada jogador fica com a posição do time.
 */
export function placementByPlayer(state: MatchState): Map<PlayerId, number> {
  const result = new Map<PlayerId, number>();
  for (const { key, position } of matchPlacement(state)) {
    for (const id of competitorPlayers(key, state)) {
      if (!result.has(id)) result.set(id, position);
    }
  }
  return result;
}

type SortablePlayer = { id: PlayerId; name: string };

/**
 * Nova ordem dos jogadores (ids), a partir da ordem atual da sessão.
 * - placement: pela colocação informada; empatados mantêm a ordem atual e quem não
 *   jogou vai para o fim;
 * - alphabetical: pelo nome, ignorando maiúsculas e acentos;
 * - random: embaralha;
 * - added: ordem em que entraram na sessão (o id cresce a cada jogador adicionado).
 */
export function sortPlayers(
  players: readonly SortablePlayer[],
  sort: PlayerSort,
  options: { placement?: Map<PlayerId, number>; random?: Random } = {},
): PlayerId[] {
  const list = [...players];
  switch (sort) {
    case 'placement': {
      const placement = options.placement ?? new Map<PlayerId, number>();
      const rank = (id: PlayerId) => placement.get(id) ?? Number.POSITIVE_INFINITY;
      // Array.prototype.sort é estável: empatados mantêm a ordem atual.
      return list.sort((a, b) => rank(a.id) - rank(b.id)).map((p) => p.id);
    }
    case 'alphabetical':
      return list
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }))
        .map((p) => p.id);
    case 'random':
      return shuffle(list, options.random ?? Math.random).map((p) => p.id);
    case 'added':
      return list.sort((a, b) => a.id - b.id).map((p) => p.id);
  }
}
