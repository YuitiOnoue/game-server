import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { AppState } from 'react-native';

import { useLatest } from '@/hooks/use-app-lifecycle';

/**
 * Mede o tempo de cada vez sem mostrar na tela (QSE-04.7). Recomeça quando `turn` muda e para com
 * o app minimizado ou fora da tela; nesses casos, `onStop` recebe a vez e o tempo ainda não
 * guardado. A função devolvida entrega esse tempo a quem termina a vez e zera a medição.
 */
export function useTurnClock(turn: number, onStop: (turn: number, ms: number) => void) {
  const latest = useLatest(onStop);
  const since = useRef<number | null>(null);

  const take = useCallback(() => {
    const ms = since.current === null ? 0 : Date.now() - since.current;
    since.current = null;
    return ms;
  }, []);

  useFocusEffect(
    useCallback(() => {
      const stop = () => {
        const ms = take();
        if (ms > 0) latest.current(turn, ms);
      };
      since.current = Date.now();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state !== 'active') stop();
        else since.current ??= Date.now();
      });
      return () => {
        subscription.remove();
        stop();
      };
    }, [latest, take, turn]),
  );

  return take;
}
