import {
  canCreateSession,
  defaultSessionName,
  formatDateTime,
  formatPlayerCount,
  moveItem,
  normalizeName,
  resolveSessionName,
  sortByRecentActivity,
  validatePlayerName,
} from './session';

describe('defaultSessionName', () => {
  it('formata data e hora com zeros à esquerda', () => {
    expect(defaultSessionName(new Date(2026, 0, 5, 8, 3))).toBe('05/01/2026 08:03');
  });
});

describe('resolveSessionName', () => {
  const now = new Date(2026, 10, 30, 20, 15);

  it('usa o nome digitado, normalizado', () => {
    expect(resolveSessionName('  Noite   de Truco ', now)).toBe('Noite de Truco');
  });

  it('usa data e hora quando vazio', () => {
    expect(resolveSessionName('   ', now)).toBe('30/11/2026 20:15');
  });
});

describe('normalizeName', () => {
  it('remove espaços extras', () => {
    expect(normalizeName('  Ana   Maria ')).toBe('Ana Maria');
  });
});

describe('validatePlayerName', () => {
  const existing = ['Ana', 'José'];

  it('rejeita nome vazio', () => {
    expect(validatePlayerName('   ', existing)).toBe('empty');
  });

  it('rejeita nome longo demais', () => {
    expect(validatePlayerName('a'.repeat(31), existing)).toBe('tooLong');
  });

  it('rejeita duplicado ignorando maiúsculas, acentos e espaços', () => {
    expect(validatePlayerName(' ana ', existing)).toBe('duplicate');
    expect(validatePlayerName('JOSE', existing)).toBe('duplicate');
  });

  it('aceita nome novo', () => {
    expect(validatePlayerName('Bia', existing)).toBeNull();
  });

  it('permite manter o próprio nome ao editar', () => {
    expect(validatePlayerName('ANA', existing, 0)).toBeNull();
    expect(validatePlayerName('Ana', existing, 1)).toBe('duplicate');
  });
});

describe('canCreateSession', () => {
  it('exige pelo menos 1 jogador', () => {
    expect(canCreateSession([])).toBe(false);
    expect(canCreateSession(['Ana'])).toBe(true);
  });
});

describe('moveItem', () => {
  it('move para cima e para baixo', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
  });

  it('ignora índices inválidos sem alterar a original', () => {
    const list = ['a', 'b'];
    expect(moveItem(list, 0, 5)).toEqual(['a', 'b']);
    expect(list).toEqual(['a', 'b']);
  });
});

describe('formatDateTime', () => {
  it('usa o formato brasileiro', () => {
    expect(formatDateTime(new Date(2026, 11, 1, 9, 7))).toBe('01/12/2026 09:07');
  });
});

describe('formatPlayerCount', () => {
  it('usa singular e plural', () => {
    expect(formatPlayerCount(1)).toBe('1 jogador');
    expect(formatPlayerCount(0)).toBe('0 jogadores');
    expect(formatPlayerCount(4)).toBe('4 jogadores');
  });
});

describe('sortByRecentActivity', () => {
  const at = (h: number) => new Date(2026, 11, 1, h);

  it('ordena pela última abertura, usando a criação quando nunca aberta', () => {
    const sessions = [
      { id: 1, createdAt: at(8), lastOpenedAt: at(12) },
      { id: 2, createdAt: at(10), lastOpenedAt: null },
      { id: 3, createdAt: at(9), lastOpenedAt: at(11) },
    ];
    expect(sortByRecentActivity(sessions).map((s) => s.id)).toEqual([1, 3, 2]);
  });

  it('desempata pelo id mais novo', () => {
    const sessions = [
      { id: 1, createdAt: at(8), lastOpenedAt: null },
      { id: 2, createdAt: at(8), lastOpenedAt: null },
    ];
    expect(sortByRecentActivity(sessions).map((s) => s.id)).toEqual([2, 1]);
  });
});
