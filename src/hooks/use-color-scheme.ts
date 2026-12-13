import { createContext, use, useSyncExternalStore } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';

import {
  resolveColorScheme,
  type ColorScheme,
  type ThemePreference,
} from '@/domain/theme-preference';

type ThemePreferenceValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  reloadPreference: () => void;
};

/** Tema escolhido (RNF-11). Fora do provedor (ex.: tela de carregamento), segue o celular. */
export const ThemePreferenceContext = createContext<ThemePreferenceValue>({
  preference: 'system',
  setPreference: () => {},
  reloadPreference: () => {},
});

export function useThemePreference(): ThemePreferenceValue {
  return use(ThemePreferenceContext);
}

const subscribeNever = () => () => {};

/**
 * Falso só no HTML do servidor e na hidratação dele (servidor de desenvolvimento web),
 * que não sabem o tema do aparelho; logo depois o React renderiza de novo com o tema certo.
 * No celular e no site publicado (sem HTML do servidor) é verdadeiro desde o início.
 */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}

/** Modo de cores em uso no app: o escolhido na tela inicial ou o do celular (RNF-11). */
export function useColorScheme(): ColorScheme {
  const { preference } = use(ThemePreferenceContext);
  const system = useSystemColorScheme();
  // Na hidratação, usa o mesmo tema do HTML do servidor (claro), para não dar aviso de diferença.
  return resolveColorScheme(preference, useIsHydrated() ? system : null);
}
