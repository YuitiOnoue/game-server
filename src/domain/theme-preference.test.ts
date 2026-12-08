import { parseThemePreference, resolveColorScheme } from './theme-preference';

describe('parseThemePreference (RNF-11)', () => {
  it('aceita os três valores', () => {
    expect(parseThemePreference('system')).toBe('system');
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
  });

  it('volta para "system" sem valor salvo ou com valor desconhecido', () => {
    expect(parseThemePreference(null)).toBe('system');
    expect(parseThemePreference(undefined)).toBe('system');
    expect(parseThemePreference('azul')).toBe('system');
  });
});

describe('resolveColorScheme (RNF-11)', () => {
  it('usa o tema escolhido, ignorando o do celular', () => {
    expect(resolveColorScheme('light', 'dark')).toBe('light');
    expect(resolveColorScheme('dark', 'light')).toBe('dark');
  });

  it('em "system", segue o celular e usa claro quando ele não informa', () => {
    expect(resolveColorScheme('system', 'dark')).toBe('dark');
    expect(resolveColorScheme('system', 'light')).toBe('light');
    expect(resolveColorScheme('system', null)).toBe('light');
    expect(resolveColorScheme('system', 'unspecified')).toBe('light');
  });
});
