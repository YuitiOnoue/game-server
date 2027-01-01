import { useEffect } from 'react';

import { activeImpostorGameQuery } from '@/db/impostor-repository';
import { activeMatchesQuery } from '@/db/matches-repository';
import { activeSecretOrderQuery } from '@/db/ordem-secreta-repository';
import { qseGameQuery } from '@/db/qse-repository';
import { activeMostLikely } from '@/db/quem-e-mais-provavel-repository';
import { impostorGames, matches, mostLikelyGames, qseGames, secretOrderRounds } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { useLastDraw } from '@/db/use-last-draw';
import { useDbQuery } from '@/db/use-db-query';
import { matchParticipantIds } from '@/domain/match';
import { andamentoDe } from '@/domain/online/espera';
import { inRoom } from '@/domain/online/one-device';
import type { PlayerId } from '@/domain/teams';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

/** Quem joga cada partida em andamento, fora o Impostor e as da Partida offline (RF-14.16). */
function outrasPartidas(db: AppDatabase, sessionId: number, codigo: string): PlayerId[][] {
  const daSala = activeMatchesQuery(db, sessionId)
    .all()
    .filter(({ state }) => !state.proibida || inRoom(state.proibida))
    .map(({ state }) => matchParticipantIds(state));
  const qse = qseGameQuery(db, sessionId).get()?.state;
  if (qse && qse.phase !== 'fim' && inRoom(qse)) daSala.push(qse.players.map((p) => p.id));
  const ordem = activeSecretOrderQuery(db, sessionId).get()?.state;
  if (ordem?.online?.roomCode === codigo) daSala.push(ordem.players.map((p) => p.id));
  const likely = activeMostLikely(db, sessionId)?.state;
  if (likely?.roomCode === codigo) daSala.push(likely.players.map((p) => p.id));
  return daSala;
}

/** RF-14.14: diz aos convidados que esperam o que está acontecendo no jogo. Fica na raiz do app. */
export function useEsperaOnline(db: AppDatabase) {
  const sala = useSalaHost();
  const sessionId = sala.fase === 'aberta' ? sala.sessionId : null;
  const codigo = sala.fase === 'aberta' ? sala.codigo : null;
  const partidas = useDbQuery(
    () =>
      sessionId === null || codigo === null
        ? null
        : {
            impostor: activeImpostorGameQuery(db, sessionId).get()?.state ?? null,
            outras: outrasPartidas(db, sessionId, codigo),
          },
    [impostorGames, matches, mostLikelyGames, qseGames, secretOrderRounds],
    `${sessionId}:${codigo}`,
  );

  useEffect(() => {
    if (sessionId === null || !partidas) return;
    const { impostor, outras } = partidas;
    salaHost.definirAndamento(sessionId, (jogador) => andamentoDe(jogador, impostor, outras));
  }, [partidas, sessionId]);

  // RF-02.11: os times do último sorteio, que no host ficam no menu (RF-02.9).
  const times = useLastDraw(db, sessionId ?? 0)?.teams;
  useEffect(() => {
    if (sessionId === null) return;
    salaHost.definirSorteio(sessionId, times?.some((time) => time.length > 0) ? times : null);
  }, [sessionId, times]);
}
