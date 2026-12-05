import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { AppState } from 'react-native';

/** Ref que sempre aponta para o valor da última renderização (para callbacks em efeitos). */
export function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

/** Chama `callback` quando o app sai do primeiro plano (minimizado ou tela bloqueada). */
export function useAppBackground(callback: () => void) {
  const latest = useLatest(callback);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') latest.current();
    });
    return () => subscription.remove();
  }, [latest]);
}

/**
 * Chama `callback` quando o app sai do primeiro plano e quando o componente sai da
 * tela. Usado pelos timers para pausar e guardar o tempo (RF-04, IMP-08.1).
 */
export function useOnLeave(callback: () => void) {
  const latest = useLatest(callback);
  useAppBackground(callback);
  useEffect(() => () => latest.current(), [latest]);
}

/**
 * Enquanto `active`, chama `onTick` na hora e a cada `intervalMs`. Usado pelos relógios
 * na tela, que calculam o tempo por `Date.now()` e não pela contagem de ticks.
 */
export function useTicker(active: boolean, onTick: () => void, intervalMs = 250) {
  const latest = useLatest(onTick);
  useEffect(() => {
    if (!active) return;
    latest.current();
    const interval = setInterval(() => latest.current(), intervalMs);
    return () => clearInterval(interval);
  }, [active, intervalMs, latest]);
}
