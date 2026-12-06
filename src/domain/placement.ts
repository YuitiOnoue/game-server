/**
 * Colocação final da partida (docs/requisitos/funcionalidades/partida.md, RF-05.9).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */
import type { MatchState } from './match';
import { totals, type ScoreKey } from './scoring';

export type Placement = {
  key: ScoreKey;
  /** 1 = primeiro lugar. Empatados dividem a posição (1º, 1º, 3º). */
  position: number;
  total: number;
  /** Saiu no meio da partida: continua classificado pelos pontos congelados. */
  departed: boolean;
};

/**
 * Classificação de quem pontua, do melhor para o pior, seguindo a condição de vitória
 * (maior ou menor pontuação). Os vencedores do resultado ficam na frente, então quem
 * vence o desempate manual fica em 1º e os outros empatados logo depois.
 * Com a partida em andamento, classifica só pelo placar atual.
 */
export function matchPlacement(state: MatchState): Placement[] {
  const sums = totals(state.score);
  const lowestWins = state.config.scoring.win.winner === 'lowest';
  const better = (a: ScoreKey, b: ScoreKey) => (lowestWins ? sums[a] - sums[b] : sums[b] - sums[a]);
  const winners = new Set(state.status === 'finished' ? (state.result?.winners ?? []) : []);
  const ranked = [...state.score.competitors].sort(
    (a, b) => Number(winners.has(b)) - Number(winners.has(a)) || better(a, b),
  );
  const placements: Placement[] = [];
  ranked.forEach((key, i) => {
    const previous = placements[i - 1];
    const tiedWithPrevious =
      previous !== undefined &&
      winners.has(previous.key) === winners.has(key) &&
      (winners.has(key) || previous.total === sums[key]);
    placements.push({
      key,
      position: tiedWithPrevious ? previous.position : i + 1,
      total: sums[key],
      departed: state.score.frozen.includes(key),
    });
  });
  return placements;
}

/** Posição em texto: "1º", "2º"… */
export const ordinal = (position: number) => `${position}º`;
