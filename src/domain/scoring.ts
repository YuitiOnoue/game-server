/**
 * Placar e pontuação (docs/requisitos/funcionalidades/partida.md, RF-05).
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
export type ScoreSheet = {
  competitors: ScoreKey[];
  rounds: Record<ScoreKey, number>[];
  /** Pontos de partida de quem entrou no meio (RF-01.7). Entram no total, fora das rodadas. */
  initial: Record<ScoreKey, number>;
  /** Quem saiu no meio: os pontos ficam congelados no placar (RF-01.7). */
  frozen: ScoreKey[];
};

export function createScoreSheet(competitors: readonly ScoreKey[]): ScoreSheet {
  return { competitors: [...competitors], rounds: [{}], initial: {}, frozen: [] };
}

export function totals(sheet: ScoreSheet): Record<ScoreKey, number> {
  const result: Record<ScoreKey, number> = {};
  for (const key of sheet.competitors) result[key] = sheet.initial[key] ?? 0;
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
  if (!sheet.competitors.includes(key) || sheet.frozen.includes(key) || !Number.isFinite(value)) {
    return sheet;
  }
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

/**
 * Quem saiu no meio da partida (RF-01.7): continua no placar com os pontos congelados.
 * Suposição: os pontos congelados ainda contam para o resultado.
 */
export function freezeCompetitor(sheet: ScoreSheet, key: ScoreKey): ScoreSheet {
  if (!sheet.competitors.includes(key) || sheet.frozen.includes(key)) return sheet;
  return { ...sheet, frozen: [...sheet.frozen, key] };
}

/**
 * Quem chegou no meio (RF-01.7) entra com os pontos informados (padrão zero).
 * Sem pontuação negativa, valores abaixo de zero viram zero.
 */
export function addCompetitor(
  sheet: ScoreSheet,
  config: ScoringConfig,
  key: ScoreKey,
  points = 0,
): ScoreSheet {
  if (sheet.competitors.includes(key)) return sheet;
  const start = Number.isFinite(points) ? Math.trunc(points) : 0;
  const value = config.allowNegative ? start : Math.max(0, start);
  return {
    ...sheet,
    competitors: [...sheet.competitors, key],
    initial: value === 0 ? sheet.initial : { ...sheet.initial, [key]: value },
  };
}

/** Quem saiu voltou com os pontos que tinha (RF-01.7): a mesma linha deixa de ficar congelada. */
export function unfreezeCompetitor(sheet: ScoreSheet, key: ScoreKey): ScoreSheet {
  if (!sheet.frozen.includes(key)) return sheet;
  return { ...sheet, frozen: sheet.frozen.filter((k) => k !== key) };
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
