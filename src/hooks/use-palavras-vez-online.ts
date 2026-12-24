import { useEffect, useSyncExternalStore } from 'react';

import { useDatabase } from '@/components/database-provider';
import { playerColorsQuery } from '@/db/player-colors-repository';
import { qseGameQuery } from '@/db/qse-repository';
import { playerColors, players, qseGames } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import type { JogadorLobby } from '@/domain/online/lobby';
import {
  lerProxima,
  telaPalavras,
  telaPalavrasEspera,
  type VezPalavras,
} from '@/domain/online/palavras';
import { useSalaDoJogo, useSalaOcupada, type SalaDoJogo } from '@/hooks/use-sala-do-jogo';
import { useSalaHost } from '@/hooks/use-sala-host';
import { palavrasVez } from '@/utils/palavras-vez';
import { salaHost } from '@/utils/sala-host';

/** FRA-01.4: Palavras é uma ferramenta e cede a sala a qualquer jogo online. */
function useOutroJogo(db: AppDatabase, sessionId: number | null, codigo: string | null): boolean {
  const ocupada = useSalaOcupada(db, sessionId, codigo);
  const quemSouEu = useDbQuery(
    () => sessionId !== null && !!qseGameQuery(db, sessionId).get(),
    [qseGames],
    sessionId ?? '',
  );
  return ocupada || quemSouEu;
}

function useVez(sessionId: number | null, codigo: string | null): VezPalavras | null {
  const vez = useSyncExternalStore(
    palavrasVez.subscribe,
    () => palavrasVez.getSnapshot(),
    () => null,
  );
  return vez && vez.sessionId === sessionId && vez.codigo === codigo ? vez : null;
}

/**
 * RF-08.12: liga a vez de Palavras à sala. Fica na raiz do app para a palavra continuar no aparelho
 * da pessoa enquanto o host usa outras telas.
 */
export function usePalavrasVezOnline(db: AppDatabase) {
  const sala = useSalaHost();
  const sessionId = sala.fase === 'aberta' ? sala.sessionId : null;
  const codigo = sala.fase === 'aberta' ? sala.codigo : null;
  const outroJogo = useOutroJogo(db, sessionId, codigo);
  const vez = useVez(sessionId, codigo);
  const jogadores = useDbQuery<JogadorLobby[]>(
    () => {
      if (sessionId === null) return [];
      const cores = new Map(
        playerColorsQuery(db, sessionId)
          .all()
          .map((row) => [row.playerId, row.slot]),
      );
      return sessionPlayersQuery(db, sessionId)
        .all()
        .map(({ id, name }) => ({ id, name, cor: cores.get(id) }));
    },
    [players, playerColors],
    sessionId ?? '',
  );
  const saiu = vez !== null && !jogadores.some(({ id }) => id === vez.jogador);

  useEffect(() => {
    // Senão, a palavra antiga voltaria ao aparelho no fim do outro jogo.
    if (vez && (outroJogo || saiu)) palavrasVez.encerrar();
  }, [outroJogo, saiu, vez]);

  useEffect(() => {
    if (sessionId === null) return;
    const ligada = vez && !outroJogo && !saiu;
    salaHost.definirJogo(
      sessionId,
      ligada
        ? {
            telaDe: (jogador) => telaPalavras(vez, jogador, jogadores),
            aoReceber: (jogador, dados) => {
              const numero = lerProxima(dados);
              if (numero !== null && jogador === vez.jogador && !vez.aqui) {
                palavrasVez.proxima(db, numero);
              }
            },
          }
        : null,
      'palavras-vez',
    );
    salaHost.definirJogo(
      sessionId,
      ligada
        ? { leitura: 'vez', telaDe: (jogador) => telaPalavrasEspera(vez, jogador, jogadores) }
        : null,
      'palavras-espera',
    );
  }, [db, jogadores, outroJogo, saiu, sessionId, vez]);
}

export type SalaPalavras = SalaDoJogo & { codigo: string; vez: VezPalavras | null };

/** Sala na tela Palavras do host. `null` no passa e repassa. */
export function usePalavrasSala(sessionId: number): SalaPalavras | null {
  const db = useDatabase();
  const sala = useSalaHost();
  const codigo = sala.fase === 'aberta' && sala.sessionId === sessionId ? sala.codigo : null;
  const aberta = useSalaDoJogo(sessionId, useOutroJogo(db, sessionId, codigo));
  const vez = useVez(sessionId, codigo);
  return aberta && codigo !== null ? { ...aberta, codigo, vez } : null;
}
