import { useEffect } from 'react';

import { useDatabase } from '@/components/database-provider';
import { activeMatchesQuery } from '@/db/matches-repository';
import { qseGameQuery } from '@/db/qse-repository';
import { matches, qseGames } from '@/db/schema';
import { expireLetter, saveAnswers, stopFromDevice } from '@/db/stop-repository';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import type { MatchState } from '@/domain/match';
import { jogadoresVinculados } from '@/domain/online/lobby';
import { inRoom } from '@/domain/online/one-device';
import { lerMensagemStop, telaStop } from '@/domain/online/stop';
import { stopMoment } from '@/domain/stop';
import type { PlayerId } from '@/domain/teams';
import { useSalaDoJogo, useSalaOcupada, type SalaDoJogo } from '@/hooks/use-sala-do-jogo';
import { useSalaHost } from '@/hooks/use-sala-host';
import { useTop5PersonOf } from '@/hooks/use-top5-online';
import { salaHost } from '@/utils/sala-host';

const CHAVE = 'stop';
const CHAVE_FIM = 'stop-fim';
/** Nenhuma sessão com sala aberta. */
const SEM_SESSAO = -1;

/** FRA-01.4: a sala tem um jogo online por vez; o Stop cede a todos os outros em andamento. */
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
  const proibida = useDbQuery(
    () =>
      sessionId !== null &&
      activeMatchesQuery(db, sessionId)
        .all()
        .some((row) => inRoom(row.state.proibida)),
    [matches],
    sessionId ?? '',
  );
  return ocupada || quemSouEu || proibida;
}

/** Jogadores que escrevem num aparelho da sala, com o host. Vazio sem sala. */
export function aparelhosDoStop(sessionId: number): PlayerId[] {
  const sala = salaHost.getSnapshot();
  if (sala.fase !== 'aberta' || sala.sessionId !== sessionId) return [];
  return [sala.hostId, ...jogadoresVinculados(sala.lobby)];
}

/** STP-05.3: abre a conferência quando o tempo da rodada online acaba. */
export function useStopExpiry(
  db: AppDatabase,
  sessionId: number,
  matchId: number,
  state: MatchState | undefined,
) {
  const round = state?.status === 'playing' ? state.stop?.round : null;
  const endsAt = round?.phase === 'writing' ? (round.endsAt ?? null) : null;
  const momento = state && endsAt !== null ? stopMoment(matchId, state) : null;
  useEffect(() => {
    if (endsAt === null || momento === null) return;
    const timer = setTimeout(
      () => expireLetter(db, matchId, momento, aparelhosDoStop(sessionId)),
      Math.max(0, endsAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [db, endsAt, matchId, momento, sessionId]);
}

/** STP-05: liga a partida em andamento à sala, em qualquer tela do host (RF-14.9). */
export function useStopOnline(db: AppDatabase) {
  const sala = useSalaHost();
  const aberta = sala.fase === 'aberta' ? sala : null;
  const sessionId = aberta?.sessionId ?? SEM_SESSAO;
  const ocupada = useOutroJogo(db, aberta?.sessionId ?? null, aberta?.codigo ?? null);
  const ativa = useDbQuery(
    () =>
      activeMatchesQuery(db, sessionId)
        .all()
        .find((row) => inRoom(row.state.stop)) ?? null,
    [matches],
    sessionId,
  );
  const pessoa = useTop5PersonOf(db, sessionId, ativa?.state);
  useStopExpiry(db, sessionId, ativa?.id ?? 0, ativa?.state);

  useEffect(() => {
    if (sessionId === SEM_SESSAO) return;
    if (!ativa || ocupada) {
      salaHost.definirJogo(sessionId, null, CHAVE);
      return;
    }
    const { id, state } = ativa;
    salaHost.definirJogo(
      sessionId,
      {
        prioritario: true,
        telaDe: (jogador) => telaStop(id, state, jogador, pessoa, Date.now()),
        aoReceber: (jogador, dados) => {
          const mensagem = lerMensagemStop(dados);
          if (!mensagem) return;
          const { momento, jogada, respostas } = mensagem;
          if (jogada === 'parar') {
            stopFromDevice(db, id, momento, jogador, respostas, aparelhosDoStop(sessionId));
          } else {
            saveAnswers(db, id, momento, jogador, respostas, jogada === 'entregar');
          }
        },
      },
      CHAVE,
    );
  }, [ativa, db, ocupada, pessoa, sessionId]);
}

/** STP-05.7: a colocação final nos aparelhos enquanto o host está na tela dela. */
export function useStopFimOnline(sessionId: number, matchId: number, state: MatchState) {
  const db = useDatabase();
  const aberta = useStopSala(sessionId, !!state.stop?.oneDevice) !== null;
  const pessoa = useTop5PersonOf(db, sessionId, state);
  useEffect(() => {
    if (!aberta) return;
    salaHost.definirJogo(
      sessionId,
      { prioritario: true, telaDe: (jogador) => telaStop(matchId, state, jogador, pessoa, 0) },
      CHAVE_FIM,
    );
    return () => salaHost.definirJogo(sessionId, null, CHAVE_FIM);
  }, [aberta, matchId, pessoa, sessionId, state]);
}

/**
 * Sala do jogo na tela do host. `null` com tudo num celular só: sem sala, na Partida offline
 * (RF-14.16) ou com a sala em outro jogo.
 */
export function useStopSala(sessionId: number, oneDevice: boolean): SalaDoJogo | null {
  const db = useDatabase();
  const sala = useSalaHost();
  const codigo = sala.fase === 'aberta' && sala.sessionId === sessionId ? sala.codigo : null;
  return useSalaDoJogo(sessionId, useOutroJogo(db, sessionId, codigo) || oneDevice);
}
