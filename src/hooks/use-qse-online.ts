import { useEffect, useSyncExternalStore } from 'react';

import { useDatabase } from '@/components/database-provider';
import { playerColorsQuery } from '@/db/player-colors-repository';
import { passQseOnline, qseGameQuery, writeQseCharacterOnline } from '@/db/qse-repository';
import { playerColors, qseGames } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import { inRoom } from '@/domain/online/one-device';
import {
  lerMensagemPassarQse,
  lerMensagemQse,
  podePassar,
  telaQse,
  timerDaVez,
} from '@/domain/online/quem-sou-eu';
import { useSalaDoJogo, useSalaOcupada, type SalaDoJogo } from '@/hooks/use-sala-do-jogo';
import { useSalaHost } from '@/hooks/use-sala-host';
import { passarQse } from '@/utils/passar-qse';
import { salaHost } from '@/utils/sala-host';
import { timerQse } from '@/utils/timer-qse';

const CHAVE = 'quem-sou-eu';

/**
 * QSE-07: liga o jogo em andamento à sala. Fica na raiz do app para valer em qualquer tela,
 * inclusive quando o host recarrega no meio do jogo (RF-14.9).
 */
export function useQseOnline(db: AppDatabase) {
  const sala = useSalaHost();
  const sessionId = sala.fase === 'aberta' ? sala.sessionId : null;
  const ocupada = useSalaOcupada(db, sessionId, sala.fase === 'aberta' ? sala.codigo : null);
  const state = useDbQuery(
    () => (sessionId === null ? null : (qseGameQuery(db, sessionId).get()?.state ?? null)),
    [qseGames],
    sessionId ?? '',
  );
  const cores = useDbQuery(
    () =>
      sessionId === null
        ? {}
        : Object.fromEntries(
            playerColorsQuery(db, sessionId)
              .all()
              .map((row) => [row.playerId, row.slot]),
          ),
    [playerColors],
    sessionId ?? '',
  );
  const timer = useSyncExternalStore(
    timerQse.subscribe,
    timerQse.getSnapshot,
    timerQse.getSnapshot,
  );
  // QSE-07.10: só o timer da vez atual deste jogo.
  const estadoTimer =
    state && timer?.sessionId === sessionId && timer.moves === state.moves ? timer.estado : null;

  useEffect(() => {
    if (sessionId === null) return;
    salaHost.definirJogo(
      sessionId,
      state && inRoom(state) && !ocupada
        ? {
            telaDe: (jogador) =>
              telaQse(state, jogador, cores, timerDaVez(state, estadoTimer, Date.now())),
            aoReceber: (jogador, dados) => {
              const passar = lerMensagemPassarQse(dados);
              if (passar) {
                const { jogada } = passar;
                if (!podePassar(state, jogador, jogada)) return;
                if (!passarQse.pedir(sessionId, jogador, jogada)) {
                  passQseOnline(db, sessionId, jogador, jogada, 0);
                }
                return;
              }
              const mensagem = lerMensagemQse(dados);
              if (mensagem) {
                writeQseCharacterOnline(db, sessionId, jogador, mensagem.passo, mensagem.texto);
              }
            },
          }
        : null,
      CHAVE,
    );
  }, [cores, db, estadoTimer, ocupada, sessionId, state]);
}

export type QseSala = SalaDoJogo;

/** Sala do jogo na tela do host. `null` no passa e repassa e na Partida offline (RF-14.16). */
export function useQseSala(sessionId: number, oneDevice: boolean): QseSala | null {
  const db = useDatabase();
  const sala = useSalaHost();
  const codigo = sala.fase === 'aberta' && sala.sessionId === sessionId ? sala.codigo : null;
  return useSalaDoJogo(sessionId, useSalaOcupada(db, sessionId, codigo) || oneDevice);
}
