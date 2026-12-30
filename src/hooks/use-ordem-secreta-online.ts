import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';

import { activeSecretOrderQuery, updateSecretOrderRound } from '@/db/ordem-secreta-repository';
import { secretOrderRounds } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import { confirmarOrdemPelaSala, telaOrdemSecreta } from '@/domain/online/ordem-secreta';
import type { SecretOrderRound } from '@/domain/ordem-secreta';
import { usePlayerColorSlots } from '@/hooks/use-player-colors';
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
  const cores = usePlayerColorSlots(sessionId);

  useEffect(() => {
    if (sessionId === null || codigo === null) return;
    const jogo =
      ativa && ativa.state.online?.roomCode === codigo
        ? {
            prioritario: true,
            telaDe: (jogador: number) => telaOrdemSecreta(ativa.id, ativa.state, jogador, cores),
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
  }, [ativa, codigo, cores, db, sessionId]);
}

/** ORD-05: os convidados veem o resultado enquanto o host está nessa tela. */
export function useOrdemSecretaFim(
  sessionId: number,
  roundId: number | undefined,
  state: SecretOrderRound | undefined,
  publicar: boolean,
) {
  const cores = usePlayerColorSlots(sessionId);
  useFocusEffect(
    useCallback(() => {
      if (!publicar || roundId === undefined || state?.phase !== 'fim') return;
      salaHost.definirJogo(
        sessionId,
        {
          prioritario: true,
          telaDe: (jogador) => telaOrdemSecreta(roundId, state, jogador, cores),
        },
        CHAVE_FIM,
      );
      return () => salaHost.definirJogo(sessionId, null, CHAVE_FIM);
    }, [cores, publicar, roundId, sessionId, state]),
  );
}
