/**
 * Placar e pontuação (docs/requisitos.md, RF-05).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

/** Quem pontua (RF-05.1). */
export type ScoreBy = 'player' | 'team';

/**
 * Condição de vitória (RF-05.3), em duas partes:
 * - `winner`: quem vence quando a partida acaba (maior ou menor pontuação);
 * - `end`: o que faz a partida acabar.
 *
 * Exemplos: "primeiro a 12" = highest + score 12; "menor vence, acaba quando alguém
 * chega a 100" = lowest + score 100; "5 rodadas" = highest + rounds 5.
 * `manual` = sem fim automático, o grupo encerra quando quiser.
 */
export type WinCondition = {
  winner: 'highest' | 'lowest';
  end: { type: 'score'; target: number } | { type: 'rounds'; count: number } | { type: 'manual' };
};

/** Empate (RF-05.8): registrar como empate ou o grupo escolhe o vencedor. */
export type TieBreak = 'draw' | 'manual';

export type ScoringConfig = {
  by: ScoreBy;
  /** Pontuação negativa permitida (RF-05.6). Se não, o total não fica abaixo de zero. */
  allowNegative: boolean;
  win: WinCondition;
  tie: TieBreak;
};

export const DEFAULT_SCORING: ScoringConfig = {
  by: 'player',
  allowNegative: false,
  win: { winner: 'highest', end: { type: 'manual' } },
  tie: 'draw',
};

/** Chave de quem pontua: "p:<id do jogador>" ou "t:<índice do time>". */
export type ScoreKey = string;
export const playerKey = (id: number): ScoreKey => `p:${id}`;
export const teamKey = (index: number): ScoreKey => `t:${index}`;

/**
 * Pontos por rodada (RF-05.2). O último item é a rodada em andamento;
 * os anteriores são rodadas fechadas.
 */
export type ScoreSheet = { competitors: ScoreKey[]; rounds: Record<ScoreKey, number>[] };

export function createScoreSheet(competitors: readonly ScoreKey[]): ScoreSheet {
  return { competitors: [...competitors], rounds: [{}] };
}

export function totals(sheet: ScoreSheet): Record<ScoreKey, number> {
  const result: Record<ScoreKey, number> = {};
  for (const key of sheet.competitors) result[key] = 0;
  for (const round of sheet.rounds) {
    for (const key of sheet.competitors) result[key] += round[key] ?? 0;
  }
  return result;
}

export const closedRounds = (sheet: ScoreSheet) => sheet.rounds.length - 1;
export const currentRoundNumber = (sheet: ScoreSheet) => sheet.rounds.length;

/**
 * Define quanto `key` fez na rodada em andamento (RF-05.5, digitação).
 * Sem pontuação negativa, o valor é ajustado para o total não ficar abaixo de zero.
 */
export function setRoundPoints(
  sheet: ScoreSheet,
  config: ScoringConfig,
  key: ScoreKey,
  value: number,
): ScoreSheet {
  if (!sheet.competitors.includes(key) || !Number.isFinite(value)) return sheet;
  const roundIndex = sheet.rounds.length - 1;
  const round = sheet.rounds[roundIndex];
  let points = Math.trunc(value);
  if (!config.allowNegative) {
    const others = totals(sheet)[key] - (round[key] ?? 0);
    points = Math.max(points, -others);
  }
  if ((round[key] ?? 0) === points) return sheet;
  const rounds = [...sheet.rounds];
  rounds[roundIndex] = { ...round, [key]: points };
  return { ...sheet, rounds };
}

/** Botões rápidos +1/−1 (RF-05.5): somam `delta` na rodada em andamento. */
export function addPoints(
  sheet: ScoreSheet,
  config: ScoringConfig,
  key: ScoreKey,
  delta: number,
): ScoreSheet {
  const current = sheet.rounds[sheet.rounds.length - 1][key] ?? 0;
  return setRoundPoints(sheet, config, key, current + delta);
}

/** Fecha a rodada em andamento e abre a próxima (RF-05.2). */
export function closeRound(sheet: ScoreSheet): ScoreSheet {
  return { ...sheet, rounds: [...sheet.rounds, {}] };
}

/** Quem sai ou entra no meio da partida (RF-01.7). Os pontos de quem saiu somem do placar. */
export function removeCompetitor(sheet: ScoreSheet, key: ScoreKey): ScoreSheet {
  if (!sheet.competitors.includes(key)) return sheet;
  return {
    competitors: sheet.competitors.filter((k) => k !== key),
    rounds: sheet.rounds.map(({ [key]: _removed, ...rest }) => rest),
  };
}

/** Quem entra no meio começa com zero (suposição). */
export function addCompetitor(sheet: ScoreSheet, key: ScoreKey): ScoreSheet {
  if (sheet.competitors.includes(key)) return sheet;
  return { ...sheet, competitors: [...sheet.competitors, key] };
}

/** Quem está na frente segundo a condição de vitória (pode haver empate). */
export function leaders(sheet: ScoreSheet, win: WinCondition): ScoreKey[] {
  const t = totals(sheet);
  const values = sheet.competitors.map((k) => t[k]);
  if (values.length === 0) return [];
  const best = win.winner === 'highest' ? Math.max(...values) : Math.min(...values);
  return sheet.competitors.filter((k) => t[k] === best);
}

/**
 * A condição de fim foi atingida? (RF-05.3)
 * - score: alguém chegou ao alvo (ou passou dele);
 * - rounds: o número de rodadas fechadas chegou ao combinado;
 * - manual: nunca.
 */
export function isEndReached(sheet: ScoreSheet, win: WinCondition): boolean {
  if (win.end.type === 'manual') return false;
  if (win.end.type === 'rounds') return closedRounds(sheet) >= win.end.count;
  const target = win.end.target;
  const t = totals(sheet);
  return sheet.competitors.some((k) => t[k] >= target);
}

/** Vencedores quando a condição de fim é atingida, ou null se a partida segue. */
export function detectVictory(sheet: ScoreSheet, win: WinCondition): ScoreKey[] | null {
  return isEndReached(sheet, win) ? leaders(sheet, win) : null;
}
