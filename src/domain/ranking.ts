/**
 * Modo ranqueado (docs/requisitos/funcionalidades/times.md, RF-02.3): força de cada
 * jogador por jogo, a partir das partidas da sessão, e sorteio de times equilibrados.
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import { gameLabel, type ExternalResult } from './external-result';
import { competitorPlayers, type MatchState } from './match';
import { matchPlacement } from './placement';
import { QSE_LABEL, type QseResultRow } from './qse-result';
import { shuffle, type Random } from './random';
import { totals } from './scoring';
import {
  divisionKey,
  drawTeams,
  EMPTY_CONSTRAINTS,
  enumerateTeams,
  freeTeamIndexes,
  type DrawResult,
  type PlayerId,
  type TeamConstraints,
  teamName,
  type Teams,
} from './teams';

/** Peso de cada critério na força do jogador (RF-02.3.1). Cada um vai de 0 a 3. */
export type RankingWeights = { wins: number; position: number; points: number };

export const DEFAULT_WEIGHTS: RankingWeights = { wins: 2, position: 1, points: 1 };
export const MAX_WEIGHT = 3;

/**
 * Freio para pouco histórico (RF-02.3.1): a força pelos resultados conta como se o
 * jogador tivesse mais estas partidas, todas na média do grupo.
 */
export const SHRINK_MATCHES = 2;

/** Nome usado no ranking para partidas do app sem nome de jogo. */
export const UNNAMED_MATCH_LABEL = 'Partida sem nome';

/** Partida ou resultado que entra no ranking da sessão. */
export type RankingEntry =
  | { kind: 'match'; gameName: string | null; state: MatchState }
  | { kind: 'external'; result: ExternalResult }
  | { kind: 'qse'; placement: QseResultRow[] };

/** Notas de 0 a 100 de um jogador numa partida, uma por critério. */
export type MatchNotes = { wins: number; position: number; points: number };

/**
 * Chave do jogo no ranking (RF-02.3.2): ignora maiúsculas, acentos e espaços
 * sobrando, para "Truco", "truco " e "TRUCO" contarem como o mesmo jogo.
 */
export function gameKey(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function entryLabel(entry: RankingEntry): string {
  if (entry.kind === 'external') return gameLabel(entry.result);
  if (entry.kind === 'qse') return QSE_LABEL;
  return entry.gameName?.trim() || UNNAMED_MATCH_LABEL;
}

/** Só partidas encerradas com resultado contam; encerrada sem vencedor no meio fica fora (RF-05.11). */
function counts(entry: RankingEntry): boolean {
  return (
    entry.kind !== 'match' ||
    (entry.state.config.table?.score !== false &&
      entry.state.status === 'finished' &&
      !!entry.state.result &&
      !entry.state.result.stopped)
  );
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
  if (
    state.config.table?.score === false ||
    state.status !== 'finished' ||
    !result ||
    result.stopped
  )
    return notes;
  const { competitors } = state.score;
  const sums = totals(state.score);
  const lowestWins = state.config.scoring.win.winner === 'lowest';
  const winners = new Set(result.winners);
  // Posição a partir de 0, com empatados (ou vencedores do empate) na mesma posição.
  const position = new Map(matchPlacement(state).map((p) => [p.key, p.position - 1]));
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

/**
 * Notas de um "Quem sou eu?" (QSE-05.4). O jogo não tem pontos, então a nota de pontos segue a
 * posição. Quem não acertou divide a posição logo depois do último que acertou.
 */
export function qseNotes(placement: readonly QseResultRow[]): Map<PlayerId, MatchNotes> {
  const last = Math.max(1, placement.length - 1);
  const guessed = placement.filter((row) => row.position !== null).length;
  return new Map(
    placement.map((row) => {
      const position = (row.position ?? guessed + 1) - 1;
      const note = ((last - position) / last) * 100;
      return [row.playerId, { wins: row.position === 1 ? 100 : 0, position: note, points: note }];
    }),
  );
}

function entryNotes(entry: RankingEntry): Map<PlayerId, MatchNotes> {
  switch (entry.kind) {
    case 'match':
      return matchNotes(entry.state);
    case 'external':
      return externalNotes(entry.result);
    case 'qse':
      return qseNotes(entry.placement);
  }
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
 * naquele jogo, puxada para a média do grupo como se houvesse SHRINK_MATCHES partidas
 * a mais na média. Quem não tem histórico recebe a média do grupo (fica neutro);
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
    for (const [id, note] of entryNotes(entry)) {
      const row = sums.get(id) ?? { total: 0, count: 0 };
      row.total += combinedNote(note, weights);
      row.count += 1;
      sums.set(id, row);
    }
  }
  const known = playerIds.filter((id) => sums.has(id));
  const raw = (id: PlayerId) => sums.get(id)!.total / sums.get(id)!.count;
  const average =
    known.length === 0 ? 50 : known.reduce((sum, id) => sum + raw(id), 0) / known.length;
  const strengths: Record<PlayerId, number> = {};
  for (const id of playerIds) {
    const row = sums.get(id);
    // Freio para pouco histórico: conta como se houvesse partidas extras na média do grupo.
    strengths[id] = row
      ? (row.total + SHRINK_MATCHES * average) / (row.count + SHRINK_MATCHES)
      : average;
  }
  return strengths;
}

/** Força média de um time. */
export function teamStrength(
  team: readonly PlayerId[],
  strengths: Record<PlayerId, number>,
): number {
  if (team.length === 0) return 0;
  return team.reduce((sum, id) => sum + (strengths[id] ?? 50), 0) / team.length;
}

/** Diferença entre o time mais forte e o mais fraco (quanto menor, mais equilibrado). */
export function imbalance(teams: Teams, strengths: Record<PlayerId, number>): number {
  const values = teams.map((team) => teamStrength(team, strengths));
  return strengthSpread(values);
}

function strengthSpread(values: readonly number[]): number {
  return Math.max(...values) - Math.min(...values);
}

/** Soma das diferenças entre todos os pares de times: desempate entre divisões (RF-02.3.4). */
export function pairwiseImbalance(teams: Teams, strengths: Record<PlayerId, number>): number {
  return pairwiseSpread(teams.map((team) => teamStrength(team, strengths)));
}

function pairwiseSpread(values: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    for (let j = i + 1; j < values.length; j++) sum += Math.abs(values[i] - values[j]);
  }
  return sum;
}

/** Até quantas divisões o sorteio ranqueado compara todas; acima disso, usa amostragem. */
export const RANKED_FULL_SEARCH_LIMIT = 20_000;

/** Quantas divisões aleatórias o sorteio compara quando há divisões demais para testar todas. */
export const RANKED_ATTEMPTS = 300;

/** Divisões até esta distância (pontos de força, 0 a 100) da melhor entram no sorteio. */
export const RANKED_MARGIN = 3;

/** Margem para erros de arredondamento ao comparar médias. */
const EPSILON = 1e-9;

type ScoredDivision = { teams: Teams; key: string; score: number; pairs: number };

/**
 * As divisões chegam ordenadas por diferença. Para cada divisão, percorre a janela
 * de diferenças equivalentes e mantém os índices em ordem crescente de soma entre
 * pares. Cada índice entra e sai da fila no máximo uma vez.
 */
function keepBestPairs(divisions: readonly ScoredDivision[]): ScoredDivision[] {
  const minima: number[] = [];
  let head = 0;
  let right = 0;
  return divisions.filter((division) => {
    while (right < divisions.length && divisions[right].score - division.score <= EPSILON) {
      while (
        minima.length > head &&
        divisions[minima[minima.length - 1]].pairs >= divisions[right].pairs
      ) {
        minima.pop();
      }
      minima.push(right++);
    }
    while (division.score - divisions[minima[head]].score > EPSILON) head++;
    return divisions[minima[head]].pairs >= division.pairs - EPSILON;
  });
}

export type RankedDrawOptions = {
  /** Último sorteio da sessão (RF-02.9): só se repete se não houver outra divisão na margem. */
  previous?: Teams | null;
  random?: Random;
  fullSearchLimit?: number;
  attempts?: number;
};

/**
 * Sorteio ranqueado (RF-02.3.4): compara as divisões que respeitam as restrições
 * (RF-02.5), todas quando são poucas ou uma amostra aleatória quando são muitas, e
 * sorteia uma entre as que ficam até RANKED_MARGIN pontos da mais equilibrada. A
 * divisão do último sorteio só volta se não houver outra dentro da margem.
 */
export function drawRankedTeams(
  playerIds: readonly PlayerId[],
  teamCount: number,
  strengths: Record<PlayerId, number>,
  constraints: TeamConstraints = EMPTY_CONSTRAINTS,
  options: RankedDrawOptions = {},
): DrawResult {
  const {
    previous = null,
    random = Math.random,
    fullSearchLimit = RANKED_FULL_SEARCH_LIMIT,
    attempts = RANKED_ATTEMPTS,
  } = options;

  // Todos fixos: não há sorteio (RF-02.2).
  const first = drawTeams(playerIds, teamCount, constraints, random);
  if (!first.ok || playerIds.every((id) => id in constraints.fixed)) return first;

  const all = enumerateTeams(playerIds, teamCount, constraints, fullSearchLimit);
  if (!all.ok) return all;
  let divisions = all.divisions;
  if (!divisions) {
    const sampled = new Map<string, Teams>([[divisionKey(first.teams), first.teams]]);
    for (let i = 1; i < attempts; i++) {
      const result = drawTeams(playerIds, teamCount, constraints, random);
      if (result.ok) sampled.set(divisionKey(result.teams), result.teams);
    }
    divisions = [...sampled.values()];
  }

  const scored: ScoredDivision[] = divisions.map((teams) => {
    const means = teams.map((team) => teamStrength(team, strengths));
    return {
      teams,
      key: divisionKey(teams),
      score: strengthSpread(means),
      pairs: pairwiseSpread(means),
    };
  });
  scored.sort((a, b) => a.score - b.score || a.pairs - b.pairs);
  const best = scored[0];
  const close = scored.filter((d) => d.score <= best.score + RANKED_MARGIN + EPSILON);
  const previousKey = previous ? divisionKey(previous) : null;
  const fresh = close.filter((d) => d.key !== previousKey);
  // Desempate: entre divisões com a mesma diferença, só fica a de menor soma entre pares.
  const pool = keepBestPairs(fresh.length > 0 ? fresh : close);
  const chosen = pool[Math.floor(random() * pool.length)].teams;

  // Times sem jogador fixo trocam de lugar ao acaso, para "Time 1" não ser sempre o mesmo.
  const free = freeTeamIndexes(constraints, teamCount);
  const shuffled = shuffle(free, random);
  const teams = chosen.map((team) => team);
  free.forEach((t, i) => (teams[shuffled[i]] = chosen[t]));
  return { ok: true, teams };
}

/**
 * Texto do resultado do sorteio ranqueado (RF-02.3.4): força média de cada time e a
 * diferença entre o mais forte e o mais fraco, nos valores arredondados que aparecem.
 */
export function rankedSummary(game: string, teamStrengths: readonly number[]): string {
  const strengths = teamStrengths.map((value, index) => `${teamName(index)} ${value}`).join(' · ');
  const diff = Math.max(...teamStrengths) - Math.min(...teamStrengths);
  return `Equilibrado por ${game}. Força média: ${strengths}. Diferença: ${diff} ${diff === 1 ? 'ponto' : 'pontos'}.`;
}
