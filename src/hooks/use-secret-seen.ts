import { useEffect, useState, useSyncExternalStore } from 'react';

import type { Colors } from '@/constants/theme';

/** Último segredo visto em cada lugar, enquanto o app está aberto. */
const lastSeen = new Map<string, string>();
const listeners = new Set<() => void>();
let nextOwnSlot = 0;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * RNF-11: se o segredo atual deste "segure para ver" já foi visto neste aparelho. Trocou o
 * segredo, volta a `false`. Sem `slot`, vale só enquanto o cartão está na tela, como no passa e
 * repassa, em que a próxima pessoa ainda não viu. Com `slot`, vale também quando ele sai e volta.
 */
export function useSecretSeen(visible: boolean, secret: string, slot?: string) {
  const [ownSlot] = useState(() => `proprio:${nextOwnSlot++}`);
  const key = slot ?? ownSlot;
  const seen = useSyncExternalStore(
    subscribe,
    () => lastSeen.get(key) === secret,
    () => false,
  );
  useEffect(() => {
    if (!visible || lastSeen.get(key) === secret) return;
    lastSeen.set(key, secret);
    listeners.forEach((listener) => listener());
  }, [visible, key, secret]);
  useEffect(
    () => () => {
      lastSeen.delete(ownSlot);
    },
    [ownSlot],
  );
  return seen;
}

/** RNF-11: segredo coberto em azul enquanto não foi visto e em cinza depois. */
export const coveredColors = (theme: (typeof Colors)[keyof typeof Colors], seen: boolean) =>
  seen
    ? { backgroundColor: theme.backgroundSelected, color: theme.text }
    : { backgroundColor: theme.accent, color: theme.onAccent };
