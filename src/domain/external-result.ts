/**
 * Resultado de jogo fora do app (docs/requisitos/funcionalidades/times.md, RF-02.10):
 * o grupo jogou algo sem partida no app e informa só quem venceu, a partir do último sorteio.
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import { teamName, type PlayerId } from './teams';

/** Jogador de um time no momento do registro (o nome fica guardado para o resumo). */
export type ResultMember = { playerId: PlayerId; name: string };

export type ExternalResult = {
  /** Nome do jogo digitado; vazio vira "Jogo fora do app". */
  gameName: string | null;
  /** Índice do time vencedor no sorteio, ou null para empate geral. */
  winnerTeam: number | null;
  /** Times do sorteio no momento do registro. */
  teams: ResultMember[][];
};

export const DEFAULT_GAME_NAME = 'Jogo fora do app';

/** Nome do jogo sem espaços sobrando, ou null se ficou vazio. */
export function normalizeGameName(name: string): string | null {
  const trimmed = name.trim();
  return trimmed === '' ? null : trimmed;
}

/** Nome exibido do jogo (RF-02.10: opcional). */
export function gameLabel(result: Pick<ExternalResult, 'gameName'>): string {
  return result.gameName ?? DEFAULT_GAME_NAME;
}

/** Ex.: "Time 2 venceu" ou "Empate". */
export function outcomeText(result: Pick<ExternalResult, 'winnerTeam'>): string {
  return result.winnerTeam === null ? 'Empate' : `${teamName(result.winnerTeam)} venceu`;
}

/**
 * Times que podem ser escolhidos como vencedores: só os que ainda têm jogadores
 * (um time esvaziado por remoções não aparece como opção).
 */
export function selectableTeams(teams: readonly (readonly unknown[])[]): number[] {
  return teams.flatMap((team, index) => (team.length > 0 ? [index] : []));
}

export type RegisterBlock = 'noDraw' | 'activeMatch' | 'alreadyRegistered';

/**
 * Motivo para não oferecer "Informar resultado", ou null se pode registrar.
 * Só um resultado por sorteio, e nunca com partida em andamento (o vencedor sai do placar).
 */
export function registerBlock(opts: {
  hasDraw: boolean;
  hasActiveMatch: boolean;
  hasResult: boolean;
}): RegisterBlock | null {
  if (!opts.hasDraw) return 'noDraw';
  if (opts.hasResult) return 'alreadyRegistered';
  if (opts.hasActiveMatch) return 'activeMatch';
  return null;
}

/**
 * Crédito de cada jogador no resumo da sessão (RF-01.8): vitória para cada jogador do
 * time vencedor; no empate geral, empate para todos os jogadores do sorteio.
 */
export function resultCredits(result: ExternalResult): {
  member: ResultMember;
  kind: 'win' | 'draw';
}[] {
  if (result.winnerTeam === null) {
    return result.teams.flat().map((member) => ({ member, kind: 'draw' as const }));
  }
  return (result.teams[result.winnerTeam] ?? []).map((member) => ({
    member,
    kind: 'win' as const,
  }));
}
