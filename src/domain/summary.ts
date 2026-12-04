/**
 * Resumo ao encerrar a sessão (docs/requisitos/funcionalidades/sessao-e-jogadores.md, RF-01.8): resultado de cada partida
 * e placar geral da sessão. Não gera estatística persistente por jogador (RF-09.2).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import { competitorLabel, joinNames, type MatchState } from './match';
import type { ScoreKey } from './scoring';
import type { PlayerId } from './teams';

export type MatchOutcome = {
  /** Número da partida na sessão, a partir de 1, na ordem em que começaram. */
  number: number;
  /** Ex.: "Ana venceu", "Empate: Time 1 e Time 2", "Não encerrada". */
  text: string;
  finished: boolean;
};

export type Standing = { playerId: PlayerId; name: string; wins: number; draws: number };

export type SessionSummary = { matches: MatchOutcome[]; standings: Standing[] };

/** Jogadores por trás de uma chave do placar: o próprio jogador ou os membros do time. */
function playersOf(key: ScoreKey, state: MatchState): PlayerId[] {
  const [kind, raw] = key.split(':');
  const id = Number(raw);
  if (kind === 'p') return [id];
  return state.teams?.[id] ?? state.turns.members[id] ?? [];
}

/**
 * Monta o resumo a partir das partidas da sessão, na ordem em que começaram.
 * Vitória de time conta para cada jogador do time; empate conta como empate para
 * cada empatado. Partidas não encerradas aparecem, mas não contam.
 * `names` traz os jogadores atuais; quem saiu no meio usa o nome guardado na partida.
 */
export function buildSessionSummary(
  states: readonly MatchState[],
  names: Record<PlayerId, string>,
): SessionSummary {
  const byPlayer = new Map<PlayerId, Standing>();
  const credit = (id: PlayerId, name: string, field: 'wins' | 'draws') => {
    const row = byPlayer.get(id) ?? { playerId: id, name, wins: 0, draws: 0 };
    row[field] += 1;
    byPlayer.set(id, row);
  };

  const matches = states.map((state, i): MatchOutcome => {
    const allNames = { ...state.departed, ...names };
    const label = (key: ScoreKey) => competitorLabel(key, allNames);
    const number = i + 1;
    if (state.status !== 'finished' || !state.result) {
      return { number, text: 'Não encerrada', finished: false };
    }
    const { winners, draw } = state.result;
    for (const key of winners) {
      for (const id of playersOf(key, state)) {
        credit(id, allNames[id] ?? 'Jogador removido', draw ? 'draws' : 'wins');
      }
    }
    const text =
      winners.length === 0
        ? 'Sem vencedor'
        : draw
          ? `Empate: ${joinNames(winners.map(label))}`
          : `${label(winners[0])} venceu`;
    return { number, text, finished: true };
  });

  const standings = [...byPlayer.values()].sort(
    (a, b) => b.wins - a.wins || b.draws - a.draws || a.name.localeCompare(b.name, 'pt-BR'),
  );
  return { matches, standings };
}
