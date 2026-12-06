import { formatAppVersion } from './app-version';

describe('formatAppVersion (RNF-09)', () => {
  it('mostra versão e build', () => {
    expect(formatAppVersion('0.5.0', '12')).toBe('v0.5.0 (build 12)');
  });

  it('mostra só a versão quando não há build', () => {
    expect(formatAppVersion('0.5.0', null)).toBe('v0.5.0');
    expect(formatAppVersion('0.5.0', '')).toBe('v0.5.0');
  });

  it('não mostra nada sem versão', () => {
    expect(formatAppVersion(undefined, '12')).toBeNull();
  });
});
