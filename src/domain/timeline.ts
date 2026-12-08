/**
 * Evolução do placar rodada a rodada (docs/requisitos/funcionalidades/partida.md, RF-05.10).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */
import type { ScoreKey, ScoreSheet } from './scoring';

export type TimelineRound = {
  /** Número da rodada, a partir de 1. */
  number: number;
  /** Pontos feitos na rodada por quem pontua. */
  points: Record<ScoreKey, number>;
  /** Total acumulado ao fim da rodada. */
  totals: Record<ScoreKey, number>;
  /** Rodada ainda aberta na partida em andamento. */
  inProgress: boolean;
};

export type ScoreTimeline = {
  competitors: ScoreKey[];
  /** Total antes da 1ª rodada: zero ou os pontos iniciais de quem entrou no meio. */
  start: Record<ScoreKey, number>;
  rounds: TimelineRound[];
  /** Menor e maior total da evolução (inclui o início), para a escala do gráfico. */
  min: number;
  max: number;
};

/**
 * Monta a evolução a partir das rodadas do placar. A rodada aberta só entra se já
 * tem pontos (ou se é a única), para a partida encerrada sem "Fechar rodada" não
 * ganhar uma rodada vazia no fim.
 */
export function scoreTimeline(sheet: ScoreSheet, finished: boolean): ScoreTimeline {
  const { competitors } = sheet;
  const start: Record<ScoreKey, number> = {};
  for (const key of competitors) start[key] = sheet.initial[key] ?? 0;

  const lastIndex = sheet.rounds.length - 1;
  const open = sheet.rounds[lastIndex];
  const openHasPoints = competitors.some((key) => (open[key] ?? 0) !== 0);
  const included = openHasPoints || lastIndex === 0 ? sheet.rounds : sheet.rounds.slice(0, -1);

  let running = { ...start };
  let min = Math.min(0, ...Object.values(start));
  let max = Math.max(0, ...Object.values(start));
  const rounds = included.map((round, i): TimelineRound => {
    const points: Record<ScoreKey, number> = {};
    const next: Record<ScoreKey, number> = {};
    for (const key of competitors) {
      points[key] = round[key] ?? 0;
      next[key] = running[key] + points[key];
      min = Math.min(min, next[key]);
      max = Math.max(max, next[key]);
    }
    running = next;
    return { number: i + 1, points, totals: next, inProgress: !finished && i === lastIndex };
  });
  return { competitors: [...competitors], start, rounds, min, max };
}

/** Distância, em pixels, entre linhas que passam pelo mesmo ponto do gráfico. */
export const OVERLAP_GAP = 4;

/**
 * Deslocamento vertical de cada linha em cada ponto do gráfico (RF-05.10). Quem
 * tem o mesmo total no mesmo ponto fica lado a lado, centrado no valor e na ordem
 * da lista. Assim duas linhas com o mesmo trecho nunca ficam uma escondida embaixo
 * da outra.
 */
export function overlapOffsets(series: readonly (readonly number[])[], gap = OVERLAP_GAP) {
  const offsets = series.map((values) => values.map(() => 0));
  const points = Math.max(0, ...series.map((values) => values.length));
  for (let i = 0; i < points; i++) {
    const groups = new Map<number, number[]>();
    series.forEach((values, s) => {
      if (i >= values.length) return;
      groups.set(values[i], [...(groups.get(values[i]) ?? []), s]);
    });
    for (const members of groups.values()) {
      members.forEach((s, rank) => {
        offsets[s][i] = (rank - (members.length - 1) / 2) * gap;
      });
    }
  }
  return offsets;
}
