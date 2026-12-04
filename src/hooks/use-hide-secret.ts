import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { AppState } from 'react-native';

/**
 * IMP-09.1: minimizar o app ou sair da tela esconde o segredo. `hide` é chamado
 * quando o app vai para segundo plano e quando a tela perde o foco.
 */
export function useHideSecret(hide: () => void) {
  const hideRef = useRef(hide);
  useLayoutEffect(() => {
    hideRef.current = hide;
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') hideRef.current();
    });
    return () => subscription.remove();
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => hideRef.current();
    }, []),
  );
}
