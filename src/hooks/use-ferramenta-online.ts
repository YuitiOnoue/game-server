import { useEffect, useId, useMemo, useRef } from 'react';

import { useDatabase } from '@/components/database-provider';
import { roleGameQuery } from '@/db/secret-roles-repository';
import { players as playersTable, roleGames } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { cabeNaSala, type TelaFerramenta } from '@/domain/online/ferramentas';
import { situacao, type JogadorLobby } from '@/domain/online/lobby';
import { inRoom } from '@/domain/online/one-device';
import { rolesDealt } from '@/domain/secret-roles';
import type { PlayerId } from '@/domain/teams';
import { usePlayerColorSlots } from '@/hooks/use-player-colors';
import { useOcupacaoDaSala } from '@/hooks/use-sala-do-jogo';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

export type SalaFerramenta = {
  /** Nome do jogo que está com a sala, ou `null`. */
  jogo: string | null;
  /** Um jogo online está com a sala (FRA-01.4): a ferramenta fica só neste celular. */
  ocupada: boolean;
  hostId: number;
  /** Convidados com o aparelho conectado agora. */
  conectados: number[];
};

/** Sala aberta da sessão na tela de uma ferramenta, e os jogadores com as cores. `sala` é `null` sem ela. */
export function useSalaFerramenta(sessionId: number): {
  sala: SalaFerramenta | null;
  jogadores: JogadorLobby[];
} {
  const db = useDatabase();
  const estado = useSalaHost();
  const aberta = estado.fase === 'aberta' && estado.sessionId === sessionId ? estado : null;
  const { jogo: jogoOnline, colocacao } = useOcupacaoDaSala(db, sessionId, aberta?.codigo ?? null);
  const comFuncoes = useDbQuery(
    () => {
      const state = roleGameQuery(db, sessionId).get()?.state;
      return rolesDealt(state) && inRoom(state);
    },
    [roleGames],
    sessionId,
  );
  const rows = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const slots = usePlayerColorSlots(sessionId);
  const jogadores = useMemo(
    () => rows.map(({ id, name }) => ({ id, name, cor: slots[id] })),
    [rows, slots],
  );
  // As funções cedem aos resultados de Quem sou eu?, deixando a sala livre para ferramentas.
  const jogo = jogoOnline ?? (comFuncoes && !colocacao ? 'Funções secretas' : null);
  return {
    sala: aberta && {
      jogo,
      ocupada: jogo !== null,
      hostId: aberta.hostId,
      conectados: Object.values(aberta.lobby.ligacoes).filter(
        (id) => situacao(aberta.lobby, id) === 'conectado',
      ),
    },
    jogadores,
  };
}

/**
 * Mostra a ferramenta aos convidados enquanto a tela do host está aberta. `telaDe` nulo não mostra
 * nada. As funções podem mudar a cada render: a sala só recebe de novo quando alguma tela muda.
 */
export function useFerramentaOnline(
  sessionId: number,
  sala: SalaFerramenta | null,
  jogadores: readonly JogadorLobby[],
  telaDe: ((jogador: PlayerId) => TelaFerramenta) | null,
  aoReceber?: (jogador: PlayerId, dados: unknown) => void,
): void {
  const chave = useId();
  const ligada = !!sala && !sala.ocupada && telaDe !== null;
  const atual = useRef({ telaDe, aoReceber });
  useEffect(() => {
    atual.current = { telaDe, aoReceber };
  });
  const telas = ligada ? JSON.stringify(jogadores.map(({ id }) => telaDe(id))) : null;

  useEffect(() => {
    if (!ligada) return;
    salaHost.definirJogo(
      sessionId,
      {
        leitura: 'ferramenta',
        telaDe: (jogador) => {
          const tela = atual.current.telaDe?.(jogador);
          return tela && cabeNaSala(tela) ? tela : null;
        },
        aoReceber: (jogador, dados) => atual.current.aoReceber?.(jogador, dados),
      },
      chave,
    );
  }, [chave, ligada, sessionId, telas]);

  // Separado do efeito acima: entre uma mudança e outra, o convidado não pode voltar para a espera.
  useEffect(() => {
    if (!ligada) return;
    return () => salaHost.definirJogo(sessionId, null, chave);
  }, [chave, ligada, sessionId]);
}
