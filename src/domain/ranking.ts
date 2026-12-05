/**
 * Modo ranqueado (docs/requisitos/funcionalidades/times.md, RF-02.3): força de cada
 * jogador por jogo, a partir das partidas da sessão, e sorteio de times equilibrados.
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import { gameLabel, type ExternalResult } from './external-result';
import { competitorPlayers, type MatchState } from './match';
import type { Random } from './random';
import { totals, type ScoreKey } from './scoring';
import {
  drawTeams,
  EMPTY_CONSTRAINTS,
  type DrawResult,
  type PlayerId,
  type TeamConstraints,
  type Teams,
} from './teams';

/** Peso de cada critério na força do jogador (RF-02.3.1). Cada um vai de 0 a 3. */
export type RankingWeights = { wins: number; position: number; points: number };

export const DEFAULT_WEIGHTS: RankingWeights = { wins: 2, position: 1, points: 1 };
export const MAX_WEIGHT = 3;

/** Nome usado no ranking para partidas do app sem nome de jogo. */
export const UNNAMED_MATCH_LABEL = 'Partida sem nome';

/** Partida ou resultado que entra no ranking da sessão. */
export type RankingEntry =
  | { kind: 'match'; gameName: string | null; state: MatchState }
  | { kind: 'external'; result: ExternalResult };

/** Notas de 0 a 100 de um jogador numa partida, uma por critério. */
export type MatchNotes = { wins: number; position: number; points: number };

/**
 * Chave do jogo no ranking (RF-02.3.2): ignora maiúsculas, acentos e espaços
 * sobrando, para "Truco", "truco " e "TRUCO" contarem como o mesmo jogo.
 */
export function gameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function entryLabel(entry: RankingEntry): string {
  if (entry.kind === 'external') return gameLabel(entry.result);
  return entry.gameName?.trim() || UNNAMED_MATCH_LABEL;
}

/** Só partidas encerradas (com resultado) contam. */
function counts(entry: RankingEntry): boolean {
  return entry.kind === 'external' || (entry.state.status === 'finished' && !!entry.state.result);
}

export type RankedGame = { key: string; label: string; count: number };

/**
 * Jogos com histórico na sessão, do mais jogado para o menos jogado (RF-02.3.3).
 * O nome exibido é o da partida mais recente daquele jogo.
 */
export function rankedGames(entries: readonly RankingEntry[]): RankedGame[] {
  const games = new Map<string, RankedGame>();
  for (const entry of entries) {
    if (!counts(entry)) continue;
    const label = entryLabel(entry);
    const key = gameKey(label);
    const game = games.get(key);
    games.set(key, { key, label, count: (game?.count ?? 0) + 1 });
  }
  return [...games.values()].sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label, 'pt-BR'),
  );
}

/** Notas de cada jogador numa partida do app. Partidas por time dão a nota do time. */
export function matchNotes(state: MatchState): Map<PlayerId, MatchNotes> {
  const notes = new Map<PlayerId, MatchNotes>();
  const result = state.result;
  if (state.status !== 'finished' || !result) return notes;
  const { competitors } = state.score;
  const sums = totals(state.score);
  const lowestWins = state.config.scoring.win.winner === 'lowest';
  // Melhor primeiro: vencedores na frente, depois pelo placar.
  const better = (a: ScoreKey, b: ScoreKey) => (lowestWins ? sums[a] - sums[b] : sums[b] - sums[a]);
  const winners = new Set(result.winners);
  const ranked = [...competitors].sort(
    (a, b) => Number(winners.has(b)) - Number(winners.has(a)) || better(a, b),
  );
  // Empatados no placar (ou vencedores do empate) dividem a mesma posição.
  const position = new Map<ScoreKey, number>();
  ranked.forEach((key, i) => {
    const previous = ranked[i - 1];
    const tiedWithPrevious =
      previous !== undefined &&
      winners.has(previous) === winners.has(key) &&
      (winners.has(key) || sums[previous] === sums[key]);
    position.set(key, tiedWithPrevious ? position.get(previous)! : i);
  });
  const values = competitors.map((key) => sums[key]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const last = Math.max(1, competitors.length - 1);

  for (const key of competitors) {
    const won = winners.has(key);
    const pointsNote =
      max === min ? 50 : ((lowestWins ? max - sums[key] : sums[key] - min) / (max - min)) * 100;
    const note: MatchNotes = {
      wins: won ? (result.draw ? 50 : 100) : 0,
      position: competitors.length === 1 ? 100 : ((last - position.get(key)!) / last) * 100,
      points: pointsNote,
    };
    for (const id of competitorPlayers(key, state)) notes.set(id, note);
  }
  return notes;
}

/** Notas de um resultado fora do app: só há vencedor, então as três seguem a vitória. */
export function externalNotes(result: ExternalResult): Map<PlayerId, MatchNotes> {
  const notes = new Map<PlayerId, MatchNotes>();
  result.teams.forEach((team, index) => {
    const value = result.winnerTeam === null ? 50 : result.winnerTeam === index ? 100 : 0;
    for (const member of team) {
      notes.set(member.playerId, { wins: value, position: value, points: value });
    }
  });
  return notes;
}

/** Pesos válidos: inteiros de 0 a 3; todos zerados voltam ao padrão. */
export function normalizeWeights(weights: Partial<RankingWeights> | undefined): RankingWeights {
  const clamp = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.min(MAX_WEIGHT, Math.max(0, Math.round(value)))
      : fallback;
  const result = {
    wins: clamp(weights?.wins, DEFAULT_WEIGHTS.wins),
    position: clamp(weights?.position, DEFAULT_WEIGHTS.position),
    points: clamp(weights?.points, DEFAULT_WEIGHTS.points),
  };
  return result.wins + result.position + result.points === 0 ? DEFAULT_WEIGHTS : result;
}

/** Nota única da partida: média ponderada dos três critérios. */
export function combinedNote(notes: MatchNotes, weights: RankingWeights): number {
  const w = normalizeWeights(weights);
  return (
    (notes.wins * w.wins + notes.position * w.position + notes.points * w.points) /
    (w.wins + w.position + w.points)
  );
}

/**
 * Força de cada jogador (0 a 100) no jogo `key`: média das notas das partidas dele
 * naquele jogo. Quem não tem histórico recebe a média do grupo (fica neutro);
 * sem nenhum histórico, todos ficam com 50.
 */
export function playerStrengths(
  entries: readonly RankingEntry[],
  key: string,
  playerIds: readonly PlayerId[],
  weights: RankingWeights = DEFAULT_WEIGHTS,
): Record<PlayerId, number> {
  const sums = new Map<PlayerId, { total: number; count: number }>();
  for (const entry of entries) {
    if (!counts(entry) || gameKey(entryLabel(entry)) !== key) continue;
    const notes = entry.kind === 'match' ? matchNotes(entry.state) : externalNotes(entry.result);
    for (const [id, note] of notes) {
      const row = sums.get(id) ?? { total: 0, count: 0 };
      row.total += combinedNote(note, weights);
      row.count += 1;
      sums.set(id, row);
    }
  }
  const known = playerIds.filter((id) => sums.has(id));
  const strengths: Record<PlayerId, number> = {};
  for (const id of known) strengths[id] = sums.get(id)!.total / sums.get(id)!.count;
  const average =
    known.length === 0 ? 50 : known.reduce((sum, id) => sum + strengths[id], 0) / known.length;
  for (const id of playerIds) if (!(id in strengths)) strengths[id] = average;
  return strengths;
}

/** Força média de um time. */
export function teamStrength(team: readonly PlayerId[], strengths: Record<PlayerId, number>): number {
  if (team.length === 0) return 0;
  return team.reduce((sum, id) => sum + (strengths[id] ?? 50), 0) / team.length;
}

/** Diferença entre o time mais forte e o mais fraco (quanto menor, mais equilibrado). */
export function imbalance(teams: Teams, strengths: Record<PlayerId, number>): number {
  const values = teams.map((team) => teamStrength(team, strengths));
  return Math.max(...values) - Math.min(...values);
}

/** Quantas divisões aleatórias o sorteio ranqueado compara. */
export const RANKED_ATTEMPTS = 300;

/**
 * Sorteio ranqueado (RF-02.3): testa várias divisões que respeitam as restrições
 * (RF-02.5) e fica com a mais equilibrada pela força média dos times. Como as
 * divisões são aleatórias, sorteios seguidos podem dar times diferentes.
 */
export function drawRankedTeams(
  playerIds: readonly PlayerId[],
  teamCount: number,
  strengths: Record<PlayerId, number>,
  constraints: TeamConstraints = EMPTY_CONSTRAINTS,
  random: Random = Math.random,
  attempts: number = RANKED_ATTEMPTS,
): DrawResult {
  let best: { teams: Teams; score: number } | null = null;
  for (let i = 0; i < attempts; i++) {
    const result = drawTeams(playerIds, teamCount, constraints, random);
    if (!result.ok) return result;
    const score = imbalance(result.teams, strengths);
    if (!best || score < best.score) best = { teams: result.teams, score };
    if (score === 0) break;
  }
  return best ? { ok: true, teams: best.teams } : drawTeams(playerIds, teamCount, constraints, random);
}
