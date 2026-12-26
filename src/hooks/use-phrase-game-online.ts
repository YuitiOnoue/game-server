import { useEffect } from 'react';

import { phraseGameQuery, applyPhraseAction } from '@/db/phrase-game-repository';
import { phraseGames } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import { PHRASE_REVEAL_MS } from '@/domain/adivinhe-a-frase';
import { phraseView, readPhraseMessage } from '@/domain/online/adivinhe-a-frase';
import { usePlayerColorSlots } from '@/hooks/use-player-colors';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

const GAME_KEY = 'adivinhe-a-frase';
/** Nenhuma sessão com sala aberta. */
const NO_SESSION = -1;

/** FRA-01.3 e RF-14.9: liga a partida salva à sala assim que o aparelho do host volta. */
export function usePhraseGameOnline(db: AppDatabase) {
  const sala = useSalaHost();
  const sessionId = sala.fase === 'aberta' ? sala.sessionId : null;
  const saved = useDbQuery(
    () => (sessionId === null ? undefined : phraseGameQuery(db, sessionId).get()),
    [phraseGames],
    sessionId ?? '',
  );
  const slots = usePlayerColorSlots(sessionId ?? NO_SESSION);
  const game =
    sala.fase === 'aberta' && saved?.roomCode === sala.codigo && saved.state.hostId === sala.hostId
      ? saved
      : undefined;

  useEffect(() => {
    if (sessionId === null) return;
    salaHost.definirJogo(
      sessionId,
      game
        ? {
            prioritario: true,
            telaDe: (playerId) => phraseView(game.id, game.state, playerId, Date.now(), slots),
            aoReceber: (playerId, data) => {
              const message = readPhraseMessage(data);
              if (message?.gameId === game.id) {
                applyPhraseAction(db, sessionId, game.id, playerId, message.turn, message.action);
              }
            },
          }
        : null,
      GAME_KEY,
    );
  }, [db, game, sessionId, slots]);

  useEffect(() => {
    if (sessionId === null) return;
    return () => {
      const current = salaHost.getSnapshot();
      if (current.fase === 'aberta' && current.sessionId === sessionId) {
        salaHost.definirJogo(sessionId, null, GAME_KEY);
      }
    };
  }, [sessionId]);

  useEffect(() => {
    if (!game || game.state.phase.kind !== 'reveal') return;
    const advanceAt = game.state.phase.endedAt + PHRASE_REVEAL_MS;
    const timer = setTimeout(
      () => {
        applyPhraseAction(db, game.sessionId, game.id, game.state.hostId, game.state.turn, {
          kind: 'advance',
        });
      },
      Math.max(0, advanceAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [db, game]);
}
