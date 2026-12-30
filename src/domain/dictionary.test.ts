import {
  availableCategory,
  categoriesOf,
  categoryFromLabel,
  cleanEntry,
  exportText,
  fitsInQr,
  MAX_FORBIDDEN,
  parseBulkText,
  parseQrShare,
  pickWord,
  planAdd,
  utf8Length,
} from './dictionary';
import { DICTIONARY_SEED } from './dictionary-seed';

describe('dicionário (RF-08)', () => {
  it('lê uma palavra por linha, com dica e proibidas opcionais (RF-08.2)', () => {
    const entries = parseBulkText(
      '  Cachorro ; Estimação ; latir, osso \n\nGato\nPraia ; Areia\n ; sem palavra',
      'Animais',
    );
    expect(entries).toEqual([
      { text: 'Cachorro', category: 'Animais', hint: 'Estimação', forbidden: ['latir', 'osso'] },
      { text: 'Gato', category: 'Animais', hint: null, forbidden: [] },
      { text: 'Praia', category: 'Animais', hint: 'Areia', forbidden: [] },
    ]);
  });

  it('muda a categoria com linhas "#" (RF-08.5)', () => {
    const entries = parseBulkText('Avulsa\n# Comidas\nPizza\n# Sem categoria\nBola', 'X');
    expect(entries.map((e) => [e.text, e.category])).toEqual([
      ['Avulsa', 'X'],
      ['Pizza', 'Comidas'],
      ['Bola', ''],
    ]);
  });

  it('limpa proibidas repetidas, iguais à palavra e além do limite', () => {
    const entry = cleanEntry({
      text: 'Gato',
      category: '',
      hint: '  ',
      forbidden: ['gato', 'miar', 'Miar', 'a', 'b', 'c', 'd', 'e'],
    });
    expect(entry?.hint).toBeNull();
    expect(entry?.forbidden).toEqual(['miar', 'a', 'b', 'c', 'd']);
    expect(entry?.forbidden).toHaveLength(MAX_FORBIDDEN);
    expect(cleanEntry({ text: '   ', category: '', hint: null, forbidden: [] })).toBeNull();
  });

  it('ignora palavras repetidas na mesma categoria e usa a grafia da categoria existente', () => {
    const existing = [{ text: 'Pizza', category: 'Comidas' }];
    const plan = planAdd(existing, parseBulkText('pizza\nPIZZA\nLasanha\nPizza', 'comidas'));
    expect(plan.duplicates).toBe(3);
    expect(plan.added).toEqual([
      { text: 'Lasanha', category: 'Comidas', hint: null, forbidden: [] },
    ]);
    // A mesma palavra em outra categoria entra.
    expect(planAdd(existing, parseBulkText('Pizza', 'Lugares')).added).toHaveLength(1);
  });

  it('exporta um texto que, colado, recria as mesmas palavras (RF-08.5)', () => {
    const entries = parseBulkText(
      '# Animais\nGato ; Bigode ; miar\nCão\n# Sem categoria\nBola',
      '',
    );
    const text = exportText(entries);
    expect(text).toBe('# Animais\nGato ; Bigode ; miar\nCão\n\n# Sem categoria\nBola');
    expect(parseBulkText(text, 'Outra')).toEqual(entries);
  });

  it('lista as categorias em ordem, com "Sem categoria" no fim', () => {
    const list = categoriesOf([
      { category: '' },
      { category: 'Objetos' },
      { category: 'Animais' },
      { category: 'Animais' },
    ]);
    expect(list).toEqual([
      { category: 'Animais', count: 2 },
      { category: 'Objetos', count: 1 },
      { category: '', count: 1 },
    ]);
    expect(categoryFromLabel('Sem categoria')).toBe('');
    expect(categoryFromLabel('Animais')).toBe('Animais');
  });

  it('sorteia sem repetir e recomeça quando todas saíram (RF-08.3)', () => {
    const words = [{ id: 1 }, { id: 2 }, { id: 3 }];
    expect(pickWord(words, new Set([1, 3]), () => 0.9)).toEqual({
      word: { id: 2 },
      restarted: false,
    });
    expect(pickWord(words, new Set([1, 2, 3]), () => 0.99)).toEqual({
      word: { id: 3 },
      restarted: true,
    });
    expect(pickWord([], new Set(), Math.random)).toBeNull();
  });

  it('a lista inicial tem 8 categorias de 100 palavras, todas as palavras com dica e proibidas, sem repetição (RF-08.4)', () => {
    expect(categoriesOf(DICTIONARY_SEED).map((c) => c.category)).toEqual([
      'Ações para mímica',
      'Animais',
      'Comidas',
      'Filmes e séries',
      'Lugares',
      'Objetos',
      'Personagens',
      'Profissões',
    ]);
    for (const { category } of categoriesOf(DICTIONARY_SEED)) {
      expect(DICTIONARY_SEED.filter((e) => e.category === category)).toHaveLength(100);
    }
    expect(DICTIONARY_SEED.every((e) => e.hint)).toBe(true);
    expect(DICTIONARY_SEED.filter((e) => e.forbidden.length !== 5)).toEqual([]);
    expect(planAdd([], DICTIONARY_SEED).duplicates).toBe(0);
  });

  test('RF-08.9: QR code de categoria usa o texto do compartilhamento', () => {
    const text = exportText([
      { text: 'Pão', category: 'Comidas', hint: 'Padaria', forbidden: ['trigo'] },
      { text: 'Uva', category: 'Comidas', hint: null, forbidden: [] },
    ]);
    expect(parseQrShare(text)).toEqual([
      { text: 'Pão', category: 'Comidas', hint: 'Padaria', forbidden: ['trigo'] },
      { text: 'Uva', category: 'Comidas', hint: null, forbidden: [] },
    ]);
    // Precisa começar com "# Categoria" e ter palavras.
    expect(parseQrShare('https://exemplo.com')).toBeNull();
    expect(parseQrShare('# Vazia')).toBeNull();
    expect(parseQrShare('auxiliar-de-jogos:preset:1:{}')).toBeNull();
  });

  test('RF-08.9: só categorias pequenas cabem num QR code', () => {
    expect(utf8Length('Pão')).toBe(4);
    expect(fitsInQr(exportText(DICTIONARY_SEED.slice(0, 5)))).toBe(true);
    const category = (name: string) =>
      exportText(DICTIONARY_SEED.filter((e) => e.category === name));
    for (const { category: name } of categoriesOf(DICTIONARY_SEED)) {
      expect([name, fitsInQr(category(name))]).toEqual([name, false]);
    }
    expect(fitsInQr(exportText(DICTIONARY_SEED))).toBe(false);
  });
});

it('volta para "Todas" quando a categoria escolhida não serve mais para o jogo (RF-08.7)', () => {
  const categories = [
    { category: 'Animais', count: 2 },
    { category: '', count: 1 },
  ];
  expect(availableCategory('Animais', categories)).toBe('Animais');
  expect(availableCategory('', categories)).toBe('');
  expect(availableCategory('Comidas', categories)).toBeNull();
  expect(availableCategory(null, categories)).toBeNull();
});
