import { createContext, use } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';

import {
  resolveColorScheme,
  type ColorScheme,
  type ThemePreference,
} from '@/domain/theme-preference';

type ThemePreferenceValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

/** Tema escolhido (RNF-11). Fora do provedor (ex.: tela de carregamento), segue o celular. */
export const ThemePreferenceContext = createContext<ThemePreferenceValue>({
  preference: 'system',
  setPreference: () => {},
});

export function useThemePreference(): ThemePreferenceValue {
  return use(ThemePreferenceContext);
}

/** Modo de cores em uso no app: o escolhido na tela inicial ou o do celular (RNF-11). */
export function useColorScheme(): ColorScheme {
  const { preference } = use(ThemePreferenceContext);
  return resolveColorScheme(preference, useSystemColorScheme());
}
