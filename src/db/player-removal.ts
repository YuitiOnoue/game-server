import { removePlayerFromMatch } from '../domain/match';
import { isFodinhaPlayer } from '../domain/fodinha';
import type { RemovalImpact } from '../domain/player-departure';
import { fodinhaGameQuery } from './fodinha-repository';
import { activeMatchesQuery } from './matches-repository';
import { phraseGameQuery } from './phrase-game-repository';
import { hasRunningGame } from './session-transfer';
import type { AppDatabase as Database } from './types';

/**
 * O que remover o jogador muda nos jogos em andamento (RF-01.7), ou null sem nenhum: aí a
 * remoção não pergunta.
 */
export function removalImpact(
  db: Database,
  sessionId: number,
  playerId: number,
): RemovalImpact | null {
  if (!hasRunningGame(db, sessionId)) return null;
  const matches = activeMatchesQuery(db, sessionId)
    .all()
    .filter(({ state }) => removePlayerFromMatch(state, playerId) !== state);
  const fodinha = fodinhaGameQuery(db, sessionId).get();
  const inFodinha = !!fodinha && isFodinhaPlayer(fodinha.state, playerId);
  const phrase = phraseGameQuery(db, sessionId).get();
  return {
    leaves: matches.length + (inFodinha ? 1 : 0),
    blocksPhrase: !!phrase?.state.players.some(({ id }) => id === playerId),
  };
}
