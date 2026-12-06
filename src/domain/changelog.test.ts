import { compareVersions, isNewSince, parseChangelog, whatsNewOnLaunch } from './changelog';

const TEXT = `# Novidades

Texto de abertura com - traço.

## 0.12.0

- Tela Novidades.

## 0.11.0

- Ordem dos turnos.
- Palavras e QR code.

## 0.10.1
`;

describe('parseChangelog (RNF-10)', () => {
  it('lê as versões e as linhas, ignorando o texto de abertura e seções vazias', () => {
    expect(parseChangelog(TEXT)).toEqual([
      { version: '0.12.0', items: ['Tela Novidades.'] },
      { version: '0.11.0', items: ['Ordem dos turnos.', 'Palavras e QR code.'] },
    ]);
  });

  it('aceita quebra de linha do Windows', () => {
    expect(parseChangelog('## 1.0.0\r\n- Loja.\r\n')).toEqual([
      { version: '1.0.0', items: ['Loja.'] },
    ]);
  });
});

describe('compareVersions', () => {
  it('compara número a número, não como texto', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBeGreaterThan(0);
    expect(compareVersions('0.9.1', '0.9.1')).toBe(0);
    expect(compareVersions('0.9.1', '1.0.0')).toBeLessThan(0);
  });

  it('isNewSince só marca versões depois da vista', () => {
    expect(isNewSince('0.12.0', '0.11.0')).toBe(true);
    expect(isNewSince('0.11.0', '0.11.0')).toBe(false);
    expect(isNewSince('0.12.0', null)).toBe(false);
  });
});

describe('whatsNewOnLaunch (RNF-10)', () => {
  const entries = parseChangelog(TEXT);

  it('primeira instalação: não abre e grava a versão', () => {
    expect(whatsNewOnLaunch(entries, '0.12.0', null, false)).toEqual({
      open: false,
      since: null,
      save: true,
    });
  });

  it('atualizou de uma versão sem a tela: abre sem destaque', () => {
    expect(whatsNewOnLaunch(entries, '0.12.0', null, true)).toEqual({
      open: true,
      since: null,
      save: true,
    });
  });

  it('atualizou: abre uma vez, destacando o que veio depois da versão vista', () => {
    expect(whatsNewOnLaunch(entries, '0.12.0', '0.11.0', true)).toEqual({
      open: true,
      since: '0.11.0',
      save: true,
    });
  });

  it('mesma versão: não abre de novo', () => {
    expect(whatsNewOnLaunch(entries, '0.12.0', '0.12.0', true).open).toBe(false);
  });

  it('versão nova sem linhas novas: só grava', () => {
    expect(whatsNewOnLaunch(entries, '0.12.1', '0.12.0', true)).toEqual({
      open: false,
      since: '0.12.0',
      save: true,
    });
  });
});
