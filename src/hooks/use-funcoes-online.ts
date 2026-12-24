import { useEffect } from 'react';

import { useDatabase } from '@/components/database-provider';
import { playerColorsQuery } from '@/db/player-colors-repository';
import { playerColors, roleGames } from '@/db/schema';
import { markRoleSeenOnline, roleGameQuery } from '@/db/secret-roles-repository';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import { lerMensagemFuncoes, telaFuncoes } from '@/domain/online/funcoes-secretas';
import { inRoom } from '@/domain/online/one-device';
import { rolesDealt } from '@/domain/secret-roles';
import { useSalaComJogo, useSalaDoJogo, type SalaDoJogo } from '@/hooks/use-sala-do-jogo';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

const CHAVE = 'funcoes-secretas';

/**
 * RF-07.8: liga a distribuição à sala. Fica na raiz do app para cada um rever a função enquanto o
 * host usa outras telas, inclusive depois de recarregar (RF-14.9).
 */
export function useFuncoesOnline(db: AppDatabase) {
  const sala = useSalaHost();
  const sessionId = sala.fase === 'aberta' ? sala.sessionId : null;
  // A distribuição dura a noite toda, então cede a sala a qualquer outro jogo (FRA-01.4).
  const outroJogo = useSalaComJogo(db, sessionId, sala.fase === 'aberta' ? sala.codigo : null);
  const state = useDbQuery(
    () => (sessionId === null ? null : (roleGameQuery(db, sessionId).get()?.state ?? null)),
    [roleGames],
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
      state && rolesDealt(state) && inRoom(state) && !outroJogo
        ? {
            cede: true,
            telaDe: (jogador) => telaFuncoes(state, jogador, cores),
            aoReceber: (jogador, dados) => {
              const mensagem = lerMensagemFuncoes(dados);
              if (mensagem) markRoleSeenOnline(db, sessionId, jogador, mensagem.distribuicao);
            },
          }
        : null,
      CHAVE,
    );
  }, [cores, db, outroJogo, sessionId, state]);
}

/** Sala da distribuição na tela do host. `null` no passa e repassa e na Partida offline (RF-14.16). */
export function useFuncoesSala(sessionId: number, oneDevice: boolean): SalaDoJogo | null {
  const db = useDatabase();
  const sala = useSalaHost();
  const codigo = sala.fase === 'aberta' && sala.sessionId === sessionId ? sala.codigo : null;
  return useSalaDoJogo(sessionId, useSalaComJogo(db, sessionId, codigo) || oneDevice);
}
