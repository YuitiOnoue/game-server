/** Tema escolhido na tela inicial (RNF-11): seguir o celular, claro ou escuro. */
export type ThemePreference = 'system' | 'light' | 'dark';

export type ColorScheme = 'light' | 'dark';

const PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

/** Valor salvo no banco; qualquer coisa desconhecida volta para "seguir o celular". */
export function parseThemePreference(value: string | null | undefined): ThemePreference {
  return PREFERENCES.includes(value as ThemePreference) ? (value as ThemePreference) : 'system';
}

/** Modo de cores em uso: o escolhido ou, em "system", o do celular (claro se ele não disser). */
export function resolveColorScheme(
  preference: ThemePreference,
  system: string | null | undefined,
): ColorScheme {
  if (preference !== 'system') return preference;
  return system === 'dark' ? 'dark' : 'light';
}
