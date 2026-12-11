/**
 * Histórico de partidas (docs/requisitos/funcionalidades/historico.md, RF-09): uma
 * linha por partida jogada na sessão, sem estatística por jogador (RF-09.2).
 * TypeScript puro: sem dependência de React Native ou do banco.
 */

import { gameLabel, outcomeText, type ExternalResult } from './external-result';
import type { FodinhaFinalLives } from './fodinha';
import { winnersOf, winReasonText, type ImpostorGame } from './impostor';
import { competitorPlayers, joinNames, type MatchState } from './match';
import { ordinal } from './placement';
import { matchOutcome, STOPPED_TEXT } from './summary';
import { teamName, type PlayerId } from './teams';

/** Nome do jogo de uma partida sem nome (a opção "Partida livre" da Nova partida). */
export const FREE_MATCH_LABEL = 'Partida livre';
export const IMPOSTOR_LABEL = 'Impostor';
export const FODINHA_LABEL = 'Fodinha';

export type HistoryKind = 'match' | 'impostor' | 'fodinha' | 'external';

export type HistoryEntry = {
  /** Único na lista, ex.: "match-12". */
  key: string;
  kind: HistoryKind;
  sessionId: number;
  /** Quando a partida terminou. */
  at: Date;
  /** Nome do jogo (RF-09.1). */
  game: string;
  /** Ex.: "Ana venceu", "Inocentes venceram", "Time 2 venceu". */
  result: string;
  /** Colocação ou detalhes do resultado, uma linha cada. */
  details: string[];
  /** Nomes de quem jogou, na ordem da partida. */
  participants: string[];
};

type Origin = { id: number; sessionId: number; at: Date };

const nameOf = (names: Record<PlayerId, string>, id: PlayerId) => names[id] ?? 'Jogador removido';

/** Partida do app encerrada (RF-01.3), com placar e colocação (RF-05.9). */
export function matchHistoryEntry(
  origin: Origin,
  match: { state: MatchState; gameName: string | null },
  names: Record<PlayerId, string>,
): HistoryEntry {
  const { state } = match;
  const allNames = { ...state.departed, ...names };
  const ids = [...new Set(state.score.competitors.flatMap((k) => competitorPlayers(k, state)))];
  const { text, placement } = matchOutcome(state, names);
  return {
    key: `match-${origin.id}`,
    kind: 'match',
    sessionId: origin.sessionId,
    at: origin.at,
    game: match.gameName ?? FREE_MATCH_LABEL,
    result: text,
    details: placement ? [placement] : [],
    participants: ids.map((id) => nameOf(allNames, id)),
  };
}

/** Partida do Impostor encerrada (IMP-06): lado vencedor, motivo e palavra; ou interrompida. */
export function impostorHistoryEntry(
  origin: Origin,
  game: ImpostorGame,
  names: Record<PlayerId, string>,
): HistoryEntry {
  const allNames = { ...names, ...game.names };
  const label = (id: PlayerId) => nameOf(allNames, id);
  const impostorsWon = game.result?.winner === 'impostors';
  // Sem resultado = encerrada no meio pelo "Encerrar partida" (RF-05.11).
  const outcome = game.result
    ? `${impostorsWon ? 'Impostores' : 'Inocentes'} venceram: ${joinNames(winnersOf(game).map(label))}`
    : STOPPED_TEXT;
  const impostors = game.impostors.map(label);
  return {
    key: `impostor-${origin.id}`,
    kind: 'impostor',
    sessionId: origin.sessionId,
    at: origin.at,
    game: IMPOSTOR_LABEL,
    result: outcome,
    details: [
      ...(game.result ? [winReasonText(game.result, label)] : []),
      `${impostors.length > 1 ? 'Impostores' : 'Impostor'}: ${joinNames(impostors)}`,
      `Palavra: ${game.word.text}`,
    ],
    participants: game.participants.map(label),
  };
}

/** Resultado de jogo fora do app (RF-02.10): time vencedor e os times. */
export function externalHistoryEntry(origin: Origin, result: ExternalResult): HistoryEntry {
  return {
    key: `external-${origin.id}`,
    kind: 'external',
    sessionId: origin.sessionId,
    at: origin.at,
    game: gameLabel(result),
    result: outcomeText(result),
    details: result.teams.flatMap((team, i) =>
      team.length > 0 ? [`${teamName(i)}: ${joinNames(team.map((m) => m.name))}`] : [],
    ),
    participants: result.teams.flat().map((m) => m.name),
  };
}

/**
 * Fodinha encerrada (RF-09.4): quem ficou com mais vidas vence; colocação por vidas.
 * Encerrada sem vencedor (RF-05.11): só as vidas de quando parou.
 */
export function fodinhaHistoryEntry(
  origin: Origin,
  result: { lives: FodinhaFinalLives[]; rounds: number; stopped?: boolean },
): HistoryEntry {
  const { lives } = result;
  const roundsText = result.rounds === 1 ? '1 rodada' : `${result.rounds} rodadas`;
  if (result.stopped) {
    return {
      key: `fodinha-${origin.id}`,
      kind: 'fodinha',
      sessionId: origin.sessionId,
      at: origin.at,
      game: FODINHA_LABEL,
      result: STOPPED_TEXT,
      details: [
        ...(lives.length > 0
          ? [`Vidas: ${lives.map((p) => `${p.name} ${p.lives}`).join(' · ')}`]
          : []),
        roundsText,
      ],
      participants: [...lives].sort((a, b) => a.playerId - b.playerId).map((p) => p.name),
    };
  }
  const best = lives[0]?.lives;
  const leaders = lives.filter((p) => p.lives === best).map((p) => p.name);
  const placement = lives
    .map((p) => {
      const position = lives.findIndex((q) => q.lives === p.lives) + 1;
      return `${ordinal(position)} ${p.name} (${livesText(p.lives)})`;
    })
    .join(' · ');
  return {
    key: `fodinha-${origin.id}`,
    kind: 'fodinha',
    sessionId: origin.sessionId,
    at: origin.at,
    game: FODINHA_LABEL,
    result:
      leaders.length === 0
        ? 'Sem vencedor'
        : leaders.length === 1
          ? `${leaders[0]} venceu`
          : `Empate: ${joinNames(leaders)}`,
    details: [...(placement ? [placement] : []), roundsText],
    participants: [...lives].sort((a, b) => a.playerId - b.playerId).map((p) => p.name),
  };
}

const livesText = (lives: number) => (Math.abs(lives) === 1 ? `${lives} vida` : `${lives} vidas`);

/** Mais recente primeiro. */
export function sortHistory(entries: readonly HistoryEntry[]): HistoryEntry[] {
  return [...entries].sort((a, b) => b.at.getTime() - a.at.getTime());
}

/** Jogos que aparecem no histórico, em ordem alfabética, para o filtro (RF-09.3). */
export function historyGames(entries: readonly HistoryEntry[]): string[] {
  return [...new Set(entries.map((e) => e.game))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Filtra pelo jogo; null = todos. */
export function filterHistory(
  entries: readonly HistoryEntry[],
  game: string | null,
): HistoryEntry[] {
  return game === null ? [...entries] : entries.filter((e) => e.game === game);
}
