import { useEffect, useId } from 'react';

import type { MatchState } from '@/domain/match';
import { sharedMatchView } from '@/domain/online/shared-score';
import type { CountdownState } from '@/domain/timer';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

export function useSharedMatch(
  sessionId: number,
  visible: boolean,
  state: MatchState | null,
  title: string,
  names: Record<number, string>,
  timer: CountdownState | null,
) {
  const room = useSalaHost();
  const roomOpen = room.fase === 'aberta' && room.sessionId === sessionId;
  const key = useId();

  useEffect(() => {
    if (!roomOpen || !visible || state?.status !== 'playing') {
      salaHost.definirJogo(sessionId, null, key);
      return;
    }
    salaHost.definirJogo(
      sessionId,
      {
        leitura: 'partida',
        telaDe: (viewer) => sharedMatchView(state, viewer, title, names, timer, Date.now()),
      },
      key,
    );
  }, [roomOpen, visible, state, title, names, timer, sessionId, key]);

  useEffect(() => () => salaHost.definirJogo(sessionId, null, key), [sessionId, key]);
}
