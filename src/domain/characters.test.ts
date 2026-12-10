import {
  appendMissingPlayers,
  drawCharacterGroup,
  drawCharacters,
  findEntry,
  formatCharacterText,
  hasLevels,
  levelStrengths,
  parseCharacterText,
  validateCharacterList,
} from './characters';
import { seededRandom } from './random';

describe('parseCharacterText (RF-16.2)', () => {
  it('lê uma linha por jogador, com nível opcional', () => {
    const { entries, errors } = parseCharacterText(
      'Yuiti; brimstone, clove, jett\n\n  Vitor ; 7; jett, sage, Jett \n',
    );
    expect(errors).toEqual([]);
    expect(entries).toEqual([
      { name: 'Yuiti', level: null, characters: ['brimstone', 'clove', 'jett'] },
      { name: 'Vitor', level: 7, characters: ['jett', 'sage'] },
    ]);
  });

  it('aponta as linhas com erro', () => {
    const { entries, errors } = parseCharacterText(
      'Ana\nBruno; 11; jett\nCarla; \nana; jett\n; jett\nDuda; ; sage',
    );
    expect(entries.map((e) => e.name)).toEqual(['ana', 'Duda']);
    expect(errors).toEqual([
      { line: 1, error: 'format' },
      { line: 2, error: 'level' },
      { line: 3, error: 'noCharacters' },
      { line: 5, error: 'emptyName' },
    ]);
  });

  it('acusa jogador repetido sem diferenciar maiúsculas e acentos', () => {
    const { errors } = parseCharacterText('Júlia; jett\njulia; sage');
    expect(errors).toEqual([{ line: 2, error: 'duplicatePlayer' }]);
  });

  it('volta ao mesmo texto ao formatar', () => {
    const text = 'Yuiti; 7; brimstone, clove\nVitor; jett';
    expect(formatCharacterText(parseCharacterText(text).entries)).toBe(text);
  });
});

describe('validateCharacterList', () => {
  const parsed = parseCharacterText('Yuiti; jett');
  it('exige nome único e linhas válidas', () => {
    expect(validateCharacterList(' ', parsed, [])).toBe('emptyName');
    expect(validateCharacterList('valorant', parsed, ['Valorant'])).toBe('duplicateName');
    expect(validateCharacterList('Valorant', parseCharacterText('x'), [])).toBe('lines');
    expect(validateCharacterList('Valorant', parseCharacterText(''), [])).toBe('empty');
    expect(validateCharacterList('Valorant', parsed, [])).toBeNull();
  });
});

describe('findEntry e appendMissingPlayers (RF-16.3, RF-16.4)', () => {
  it('liga o jogador pelo nome sem acento', () => {
    const { entries } = parseCharacterText('Júlia; jett');
    expect(findEntry(entries, 'julia')?.name).toBe('Júlia');
    expect(findEntry(entries, 'Ana')).toBeUndefined();
  });

  it('acrescenta linhas para quem falta', () => {
    expect(appendMissingPlayers('Ana; jett\n', ['Ana', 'Bruno'])).toBe('Ana; jett\nBruno; ');
    expect(appendMissingPlayers('', ['Bruno'])).toBe('Bruno; ');
  });
});

describe('drawCharacterGroup (RF-16.5)', () => {
  it('nunca repete quando é possível', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const result = drawCharacterGroup(
        [
          { playerId: 1, characters: ['jett'] },
          { playerId: 2, characters: ['jett', 'sage'] },
          { playerId: 3, characters: ['jett', 'sage', 'omen'] },
        ],
        seededRandom(seed),
      );
      expect(result.map((r) => r.character)).toEqual(['jett', 'sage', 'omen']);
      expect(result.every((r) => !r.repeated)).toBe(true);
    }
  });

  it('marca quem teve que repetir', () => {
    const result = drawCharacterGroup(
      [
        { playerId: 1, characters: ['jett'] },
        { playerId: 2, characters: ['Jett'] },
      ],
      seededRandom(3),
    );
    expect(result.filter((r) => r.repeated)).toHaveLength(1);
    expect(result.map((r) => r.playerId)).toEqual([1, 2]);
  });
});

describe('drawCharacters', () => {
  const teams = [
    [
      { playerId: 1, characters: ['jett'] },
      { playerId: 2, characters: ['jett', 'sage'] },
    ],
    [
      { playerId: 3, characters: ['jett'] },
      { playerId: 4, characters: ['sage'] },
    ],
  ];

  it('sem repetir no time deixa repetir entre times', () => {
    const result = drawCharacters(teams, 'team', seededRandom(1));
    expect(result.every((r) => !r.repeated)).toBe(true);
    expect(result.find((r) => r.playerId === 3)?.character).toBe('jett');
  });

  it('ninguém repete marca repetição entre times', () => {
    const result = drawCharacters(teams, 'all', seededRandom(1));
    expect(result.some((r) => r.repeated)).toBe(true);
  });

  it('pode repetir não marca ninguém', () => {
    const result = drawCharacters(teams, 'none', seededRandom(1));
    expect(result.every((r) => !r.repeated)).toBe(true);
    expect(result).toHaveLength(4);
  });
});

describe('levelStrengths (RF-02.3.5)', () => {
  it('usa nível × 10 e a média para quem não tem nível', () => {
    const { entries } = parseCharacterText('Ana; 8; jett\nBruno; 4; sage\nCarla; omen');
    expect(hasLevels(entries)).toBe(true);
    expect(
      levelStrengths(
        [
          { id: 1, name: 'ana' },
          { id: 2, name: 'Bruno' },
          { id: 3, name: 'Carla' },
          { id: 4, name: 'Duda' },
        ],
        entries,
      ),
    ).toEqual({ 1: 80, 2: 40, 3: 60, 4: 60 });
  });

  it('sem nenhum nível, todos ficam com 50', () => {
    const { entries } = parseCharacterText('Ana; jett');
    expect(hasLevels(entries)).toBe(false);
    expect(levelStrengths([{ id: 1, name: 'Ana' }], entries)).toEqual({ 1: 50 });
  });
});
