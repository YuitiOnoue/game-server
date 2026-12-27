import { useDatabase } from '@/components/database-provider';
import { activeImpostorGameQuery } from '@/db/impostor-repository';
import { activeMatchesQuery } from '@/db/matches-repository';
import { activeTop5 } from '@/db/meu-top-5-repository';
import { activeSecretOrderQuery } from '@/db/ordem-secreta-repository';
import { phraseGameQuery } from '@/db/phrase-game-repository';
import { qseGameQuery } from '@/db/qse-repository';
import { roleGameQuery } from '@/db/secret-roles-repository';
import {
  impostorGames,
  matches,
  phraseGames,
  qseGames,
  roleGames,
  secretOrderRounds,
} from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { inRoom } from '@/domain/online/one-device';
import { SECRET_ORDER } from '@/domain/ordem-secreta';
import { rolesDealt } from '@/domain/secret-roles';

/** Nome do jogo que está com a sala (RF-19.5), ou `null` se ela está livre para a Campainha. */
export function useJogoNaSala(
  sessionId: number,
  sala: { codigo: string; hostId: number } | null,
): string | null {
  const db = useDatabase();
  // FRA-01.4: um jogo online por vez, para cada convidado ver só um.
  const frase = useDbQuery(() => phraseGameQuery(db, sessionId).get(), [phraseGames], sessionId);
  const impostor = useDbQuery(
    () => activeImpostorGameQuery(db, sessionId).get(),
    [impostorGames],
    sessionId,
  );
  const qse = useDbQuery(() => qseGameQuery(db, sessionId).get(), [qseGames], sessionId);
  const top5 = useDbQuery(() => activeTop5(db, sessionId), [matches], sessionId);
  const ordem = useDbQuery(
    () => activeSecretOrderQuery(db, sessionId).get()?.state.online,
    [secretOrderRounds],
    sessionId,
  );
  const proibida = useDbQuery(
    () =>
      activeMatchesQuery(db, sessionId)
        .all()
        .find((row) => inRoom(row.state.proibida))?.gameName,
    [matches],
    sessionId,
  );
  const stop = useDbQuery(
    () =>
      activeMatchesQuery(db, sessionId)
        .all()
        .some((row) => inRoom(row.state.stop)),
    [matches],
    sessionId,
  );
  const funcoes = useDbQuery(
    () => {
      const state = roleGameQuery(db, sessionId).get()?.state;
      return rolesDealt(state) && inRoom(state);
    },
    [roleGames],
    sessionId,
  );
  if (!sala) return null;
  return inRoom(impostor?.state.config)
    ? 'Impostor'
    : frase?.roomCode === sala.codigo && frase.state.hostId === sala.hostId
      ? 'Adivinhe a frase'
      : qse && inRoom(qse.state) && qse.state.phase !== 'fim'
        ? 'Quem sou eu?'
        : top5
          ? 'Meu top 5'
          : ordem?.roomCode === sala.codigo
            ? SECRET_ORDER
            : proibida
              ? proibida
              : stop
                ? 'Stop'
                : funcoes
                  ? 'Funções secretas'
                  : null;
}
