import { useEffect, useMemo } from 'react';

import { useDatabase } from '@/components/database-provider';
import { activeImpostorGameQuery } from '@/db/impostor-repository';
import { activeTop5 } from '@/db/meu-top-5-repository';
import { phraseGameQuery } from '@/db/phrase-game-repository';
import { playerColorsQuery } from '@/db/player-colors-repository';
import { qseGameQuery, writeQseCharacterOnline } from '@/db/qse-repository';
import { impostorGames, matches, phraseGames, playerColors, qseGames } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import { jogadoresVinculados, situacao } from '@/domain/online/lobby';
import { inRoom } from '@/domain/online/one-device';
import { lerMensagemQse, telaQse } from '@/domain/online/quem-sou-eu';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

const CHAVE = 'quem-sou-eu';

/** FRA-01.4: a sala tem um jogo online por vez; o Impostor, Adivinhe a frase e Meu top 5 ficam com ela. */
function useSalaOcupada(db: AppDatabase, sessionId: number | null, codigo: string | null) {
  return useDbQuery(
    () =>
      sessionId !== null &&
      (inRoom(activeImpostorGameQuery(db, sessionId).get()?.state.config) ||
        phraseGameQuery(db, sessionId).get()?.roomCode === codigo ||
        !!activeTop5(db, sessionId)),
    [impostorGames, matches, phraseGames],
    `${sessionId}:${codigo}`,
  );
}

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

  useEffect(() => {
    if (sessionId === null) return;
    salaHost.definirJogo(
      sessionId,
      state && inRoom(state) && !ocupada
        ? {
            telaDe: (jogador) => telaQse(state, jogador, cores),
            aoReceber: (jogador, dados) => {
              const mensagem = lerMensagemQse(dados);
              if (mensagem) {
                writeQseCharacterOnline(db, sessionId, jogador, mensagem.passo, mensagem.texto);
              }
            },
          }
        : null,
      CHAVE,
    );
  }, [cores, db, ocupada, sessionId, state]);
}

export type QseSala = {
  hostId: number;
  /** Jogadores com o aparelho conectado agora. Quem caiu volta a usar o celular do host. */
  conectados: number[];
  /** Jogadores com aparelho na sala, mesmo que tenha caído (QSE-07.3). */
  vinculados: number[];
};

/** Sala do jogo na tela do host. `null` no passa e repassa e na Partida offline (RF-14.16). */
export function useQseSala(sessionId: number, oneDevice: boolean): QseSala | null {
  const db = useDatabase();
  const sala = useSalaHost();
  const aberta = sala.fase === 'aberta' && sala.sessionId === sessionId ? sala : null;
  const ocupada = useSalaOcupada(db, sessionId, aberta?.codigo ?? null);
  const hostId = aberta?.hostId;
  const lobby = aberta?.lobby;
  return useMemo(
    () =>
      oneDevice || ocupada || hostId === undefined || !lobby
        ? null
        : {
            hostId,
            conectados: Object.values(lobby.ligacoes).filter(
              (id) => situacao(lobby, id) === 'conectado',
            ),
            vinculados: jogadoresVinculados(lobby),
          },
    [hostId, lobby, ocupada, oneDevice],
  );
}
