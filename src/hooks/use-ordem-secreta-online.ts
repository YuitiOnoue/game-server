import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { activeMatchesQuery } from '@/db/matches-repository';
import { qseGameQuery } from '@/db/qse-repository';
import { activeSecretOrderQuery, updateSecretOrderRound } from '@/db/ordem-secreta-repository';
import { matches, qseGames, secretOrderRounds } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import { inRoom } from '@/domain/online/one-device';
import { confirmarOrdemPelaSala, telaOrdemSecreta } from '@/domain/online/ordem-secreta';
import type { SecretOrderRound } from '@/domain/ordem-secreta';
import { useSalaOcupada } from '@/hooks/use-sala-do-jogo';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

const CHAVE = 'ordem-secreta';
const CHAVE_FIM = 'ordem-secreta-fim';

/** ORD-05: volta a publicar a rodada salva quando o host retorna à sala. */
export function useOrdemSecretaOnline(db: AppDatabase) {
  const sala = useSalaHost();
  const sessionId = sala.fase === 'aberta' ? sala.sessionId : null;
  const codigo = sala.fase === 'aberta' ? sala.codigo : null;
  const ativa = useDbQuery(
    () => (sessionId === null ? null : activeSecretOrderQuery(db, sessionId).get()),
    [secretOrderRounds],
    sessionId ?? '',
  );

  useEffect(() => {
    if (sessionId === null || codigo === null) return;
    const jogo =
      ativa && ativa.state.online?.roomCode === codigo
        ? {
            prioritario: true,
            telaDe: (jogador: number) => telaOrdemSecreta(ativa.id, ativa.state, jogador),
            aoReceber: (jogador: number, dados: unknown) => {
              if (typeof dados !== 'object' || !dados || !('acao' in dados)) return;
              if (dados.acao !== 'ordem-secreta-vi') return;
              updateSecretOrderRound(db, sessionId, ativa.id, (state) =>
                confirmarOrdemPelaSala(state, codigo, ativa.id, jogador, dados),
              );
            },
          }
        : null;
    salaHost.definirJogo(sessionId, jogo, CHAVE);
  }, [ativa, codigo, db, sessionId]);
}

/** ORD-05: os convidados veem o resultado enquanto o host está nessa tela. */
export function useOrdemSecretaFim(
  sessionId: number,
  roundId: number | undefined,
  state: SecretOrderRound | undefined,
  publicar: boolean,
) {
  useFocusEffect(
    useCallback(() => {
      if (!publicar || roundId === undefined || state?.phase !== 'fim') return;
      salaHost.definirJogo(
        sessionId,
        { prioritario: true, telaDe: (jogador) => telaOrdemSecreta(roundId, state, jogador) },
        CHAVE_FIM,
      );
      return () => salaHost.definirJogo(sessionId, null, CHAVE_FIM);
    }, [publicar, roundId, sessionId, state]),
  );
}

/** FRA-01.4: um resultado na sala cede a outra partida em andamento. */
export function useOutraPartidaNaSala(
  db: AppDatabase,
  sessionId: number | null,
  codigo: string | null,
): boolean {
  const ocupada = useSalaOcupada(db, sessionId, codigo);
  const outras = useDbQuery(
    () => {
      if (sessionId === null) return false;
      const qse = qseGameQuery(db, sessionId).get()?.state;
      return (
        (!!qse && qse.phase !== 'fim' && inRoom(qse)) ||
        activeMatchesQuery(db, sessionId)
          .all()
          .some(({ state }) => inRoom(state.proibida) || inRoom(state.stop))
      );
    },
    [qseGames, matches],
    sessionId ?? '',
  );
  return ocupada || outras;
}
