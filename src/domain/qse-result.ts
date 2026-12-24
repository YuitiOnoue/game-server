/**
 * Resultado do "Quem sou eu?" (docs/requisitos/jogos/quem-sou-eu.md, QSE-05.4): a colocação final
 * guardada para o histórico, o ranking, o resumo da sessão e as estatísticas.
 */
import { joinParticipantText, type ParticipantText } from './participant-text';
import { ordinal } from './placement';
import { qsePlacement, type QseState } from './quem-sou-eu';
import { playerKey } from './scoring';

/** Nome do jogo no histórico, no ranking e nas estatísticas. */
export const QSE_LABEL = 'Quem sou eu?';

/** Linha da colocação final, com o nome do jogador na hora. */
export type QseResultRow = {
  playerId: number;
  name: string;
  character: string;
  /** `null`: não acertou, no jogo que acaba com 3 acertos (QSE-05.3). */
  position: number | null;
};

/** Colocação de um jogo que chegou ao fim; `null` em andamento. */
export function qseResultRows(state: QseState): QseResultRow[] | null {
  if (state.phase !== 'fim') return null;
  return qsePlacement(state).map(({ player, character, position }) => ({
    playerId: player.id,
    name: player.name,
    character,
    position,
  }));
}

/** Vence o 1º lugar, que é sempre um só (QSE-05.1). */
export function qseWinner(rows: readonly QseResultRow[]): QseResultRow | undefined {
  return rows.find((row) => row.position === 1);
}

const participant = (row: QseResultRow) => ({ key: playerKey(row.playerId), name: row.name });

/** Ex.: "Ana venceu". */
export function qseOutcomeParts(rows: readonly QseResultRow[]): ParticipantText {
  const winner = qseWinner(rows);
  return winner ? [participant(winner), ' venceu'] : ['Sem vencedor'];
}

/** Ex.: "1º Ana (Batman) · 2º Bia (Shrek)". Quem não acertou vai no fim, sem posição. */
export function qsePlacementParts(rows: readonly QseResultRow[]): ParticipantText {
  return joinParticipantText(
    rows.map((row) => [
      ...(row.position === null ? [] : [`${ordinal(row.position)} `]),
      participant(row),
      ` (${row.character}${row.position === null ? ', não acertou' : ''})`,
    ]),
    ' · ',
  );
}
