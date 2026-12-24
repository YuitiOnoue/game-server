import { router } from 'expo-router';
import type { ReactNode } from 'react';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ACTION_ICONS } from '@/constants/icons';
import { players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { faltaNaSala } from '@/domain/online/lobby';
import { useSessionRoom } from '@/hooks/use-session-room';

/**
 * Ação que toma o lugar de começar enquanto a sala não permite uma partida online (RF-14.16): sem
 * ela, o jogo cairia no passa e repassa. `null` quando dá para começar, ou na Partida offline.
 */
export function useRoomAction(sessionId: number, online: boolean): ReactNode {
  const db = useDatabase();
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const room = useSessionRoom(sessionId);
  const falta = faltaNaSala(
    room,
    players.map((p) => p.id),
  );
  if (!online || !falta) return null;
  return (
    <>
      {falta !== 'sala' && (
        <Notice
          text={
            falta === 'conexao'
              ? 'Reconectando à sala…'
              : 'Para começar, alguém precisa entrar na sala com o próprio celular.'
          }
        />
      )}
      <PrimaryButton
        label={falta === 'sala' ? 'Abrir sala online' : 'Ver sala online'}
        icon={ACTION_ICONS.salaOnline}
        onPress={() =>
          router.push({ pathname: '/sessao/[id]/sala', params: { id: String(sessionId) } })
        }
      />
    </>
  );
}
