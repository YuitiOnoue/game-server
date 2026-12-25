import { useEffect, useMemo, useSyncExternalStore } from 'react';

import { useDatabase } from '@/components/database-provider';
import { activeMatchesQuery, matchByIdQuery } from '@/db/matches-repository';
import { qseGameQuery } from '@/db/qse-repository';
import { matches, players as playersTable, qseGames } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import type { MatchState } from '@/domain/match';
import { situacao } from '@/domain/online/lobby';
import { inRoom } from '@/domain/online/one-device';
import { lerMensagemProibida, telaProibida } from '@/domain/online/palavra-proibida';
import { needsGroupForbidden } from '@/domain/palavra-proibida';
import { currentTurn } from '@/domain/turns';
import { useAppBackground } from '@/hooks/use-app-lifecycle';
import { usePlayerColorSlots } from '@/hooks/use-player-colors';
import { useSalaDoJogo, useSalaOcupada, type SalaDoJogo } from '@/hooks/use-sala-do-jogo';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';
import {
  esgotarVez,
  jogarProibida,
  pararRelogio,
  pausarVez,
  relogioProibida,
} from '@/utils/vez-proibida';

const CHAVE = 'palavra-proibida';
const CHAVE_FIM = 'palavra-proibida-fim';
/** Nenhuma sessão com sala aberta. */
const SEM_SESSAO = -1;

/** FRA-01.4: a sala tem um jogo online por vez; este cede também ao Quem sou eu? em andamento. */
function useOutroJogo(db: AppDatabase, sessionId: number | null, codigo: string | null): boolean {
  const ocupada = useSalaOcupada(db, sessionId, codigo);
  const quemSouEu = useDbQuery(
    () => {
      const qse = sessionId === null ? undefined : qseGameQuery(db, sessionId).get();
      return !!qse && inRoom(qse.state) && qse.state.phase !== 'fim';
    },
    [qseGames],
    sessionId ?? '',
  );
  return ocupada || quemSouEu;
}

/** Tempo da vez em andamento, ou `null` com ela parada. */
export function useRelogioProibida() {
  return useSyncExternalStore(
    relogioProibida.subscribe,
    relogioProibida.getSnapshot,
    relogioProibida.getSnapshot,
  );
}

/** Nomes de quem joga, inclusive de quem já saiu da sessão. */
export function useNomesProibida(
  db: AppDatabase,
  sessionId: number,
  state: MatchState | undefined,
): Record<number, string> {
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const departed = state?.departed;
  return useMemo(
    () => ({ ...departed, ...Object.fromEntries(players.map((p) => [p.id, p.name])) }),
    [departed, players],
  );
}

/**
 * PRO-06: liga a partida em andamento à sala e cuida do tempo da vez, com ou sem sala. Fica na
 * raiz do app para valer em qualquer tela, inclusive quando o host recarrega (RF-14.9).
 */
export function useProibidaOnline(db: AppDatabase) {
  const sala = useSalaHost();
  const aberta = sala.fase === 'aberta' ? sala : null;
  const sessionId = aberta?.sessionId ?? SEM_SESSAO;
  const ocupada = useOutroJogo(db, aberta?.sessionId ?? null, aberta?.codigo ?? null);
  const ativa = useDbQuery(
    () =>
      activeMatchesQuery(db, sessionId)
        .all()
        .find((row) => inRoom(row.state.proibida)) ?? null,
    [matches],
    sessionId,
  );
  const nomes = useNomesProibida(db, sessionId, ativa?.state);
  const cores = usePlayerColorSlots(sessionId);
  const relogio = useRelogioProibida();
  useTempoDaVez(db);

  // PRO-06.6: quem descreve caiu, ou a sala não alcança mais o aparelho dele.
  const descreve = ativa ? currentTurn(ativa.state.turns).player : null;
  const alcanca =
    !!aberta &&
    !ocupada &&
    aberta.conexao === 'conectada' &&
    descreve !== null &&
    situacao(aberta.lobby, descreve) === 'conectado';
  const parar = relogio?.remoto && !alcanca ? relogio.matchId : null;
  useEffect(() => {
    if (parar !== null) pausarVez(db, parar);
  }, [db, parar]);

  useEffect(() => {
    if (sessionId === SEM_SESSAO) return;
    if (!ativa || ocupada) {
      salaHost.definirJogo(sessionId, null, CHAVE);
      return;
    }
    const { id, state } = ativa;
    const acabaEm = relogio?.matchId === id ? relogio.acabaEm : null;
    salaHost.definirJogo(
      sessionId,
      {
        // Enquanto o host pede palavras novas, os aparelhos mostram os campos (PRO-06.7).
        prioritario: !needsGroupForbidden(state),
        telaDe: (jogador) => telaProibida(id, state, jogador, nomes, acabaEm, Date.now(), cores),
        aoReceber: (jogador, dados) => {
          const mensagem = lerMensagemProibida(dados);
          if (mensagem?.partida === id) {
            jogarProibida(db, id, jogador, mensagem.vez, mensagem.jogada);
          }
        },
      },
      CHAVE,
    );
  }, [ativa, cores, db, nomes, ocupada, relogio, sessionId]);
}

function useTempoDaVez(db: AppDatabase) {
  const relogio = useRelogioProibida();
  const matchId = relogio?.matchId ?? 0;
  const state = useDbQuery(() => matchByIdQuery(db, matchId).get()?.state, [matches], matchId);
  const turn = state?.status === 'playing' ? state.proibida?.turn : null;
  const semVez = !!relogio && (!turn || turn.over);

  useEffect(() => {
    if (semVez) pararRelogio();
  }, [semVez]);

  useEffect(() => {
    if (!relogio) return;
    const timer = setTimeout(
      () => esgotarVez(db, relogio.matchId),
      Math.max(0, relogio.acabaEm - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [db, relogio]);

  // PRO-03.6: minimizar o app para o tempo, em qualquer tela.
  useAppBackground(() => {
    if (relogio) pausarVez(db, relogio.matchId);
  });
}

/** PRO-05.1: a colocação final nos aparelhos enquanto o host está na tela dela. */
export function useProibidaFimOnline(
  sessionId: number,
  matchId: number,
  state: MatchState,
  nomes: Record<number, string>,
) {
  const cores = usePlayerColorSlots(sessionId);
  const aberta = useProibidaSala(sessionId, !!state.proibida?.oneDevice) !== null;
  useEffect(() => {
    if (!aberta) return;
    salaHost.definirJogo(
      sessionId,
      {
        prioritario: true,
        telaDe: (jogador) => telaProibida(matchId, state, jogador, nomes, null, 0, cores),
      },
      CHAVE_FIM,
    );
    return () => salaHost.definirJogo(sessionId, null, CHAVE_FIM);
  }, [aberta, cores, matchId, nomes, sessionId, state]);
}

/**
 * Sala do jogo na tela do host. `null` no passa e repassa, na Partida offline (RF-14.16) ou com a
 * sala em outro jogo.
 */
export function useProibidaSala(sessionId: number, oneDevice: boolean): SalaDoJogo | null {
  const db = useDatabase();
  const sala = useSalaHost();
  const codigo = sala.fase === 'aberta' && sala.sessionId === sessionId ? sala.codigo : null;
  return useSalaDoJogo(sessionId, useOutroJogo(db, sessionId, codigo) || oneDevice);
}
