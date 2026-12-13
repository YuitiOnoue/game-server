import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { getSetting, setSetting, THEME_PREFERENCE } from '@/db/settings-repository';
import { parseThemePreference, type ThemePreference } from '@/domain/theme-preference';
import { ThemePreferenceContext } from '@/hooks/use-color-scheme';

/**
 * No aparelho, avisa o sistema do tema escolhido, para teclado e janelas nativas
 * acompanharem o app. A web não tem esse ajuste: lá só as cores do app mudam.
 */
function applyToNative(preference: ThemePreference) {
  if (Platform.OS === 'web') return;
  Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
}

/** Lê e grava o tema escolhido na tela inicial (RNF-11). Fica abaixo do DatabaseProvider. */
export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const db = useDatabase();
  const [preference, setState] = useState<ThemePreference>(() =>
    parseThemePreference(getSetting(db, THEME_PREFERENCE)),
  );

  useEffect(() => applyToNative(preference), [preference]);

  const value = useMemo(
    () => ({
      preference,
      setPreference: (next: ThemePreference) => {
        setSetting(db, THEME_PREFERENCE, next);
        setState(next);
      },
      reloadPreference: () => setState(parseThemePreference(getSetting(db, THEME_PREFERENCE))),
    }),
    [db, preference],
  );

  return <ThemePreferenceContext value={value}>{children}</ThemePreferenceContext>;
}
