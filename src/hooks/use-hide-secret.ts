import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useAppBackground, useLatest } from '@/hooks/use-app-lifecycle';

/**
 * IMP-09.1: minimizar o app ou sair da tela esconde o segredo. `hide` é chamado
 * quando o app vai para segundo plano e quando a tela perde o foco.
 */
export function useHideSecret(hide: () => void) {
  const hideRef = useLatest(hide);
  useAppBackground(hide);

  useFocusEffect(
    useCallback(() => {
      return () => hideRef.current();
    }, [hideRef]),
  );
}
