import { seededRandom } from './random';
import {
  availableOptions,
  listSource,
  sourceListId,
  SPIN_TURNS,
  spinIndex,
  targetRotation,
  validateWheelList,
  WHEEL_LETTERS,
} from './wheel';

describe('roleta (RF-06.3, RF-06.4)', () => {
  it('identifica a origem das opções', () => {
    expect(sourceListId('players')).toBeNull();
    expect(sourceListId(listSource(7))).toBe(7);
  });

  it('tira as opções já sorteadas, sem reposição (RF-06.4)', () => {
    expect(availableOptions(['A', 'B', 'C'], ['B'])).toEqual(['A', 'C']);
    expect(availableOptions(['A', 'B'], [])).toEqual(['A', 'B']);
  });

  it('sorteia todos os índices', () => {
    const random = seededRandom(3);
    const seen = new Set<number>();
    for (let i = 0; i < 100; i++) seen.add(spinIndex(4, random));
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
    expect(spinIndex(3, () => 0.9999999)).toBe(2);
  });

  it('para a opção sorteada sob o ponteiro, depois de algumas voltas', () => {
    for (const [current, index, count] of [
      [0, 0, 4],
      [0, 3, 4],
      [1500, 1, 3],
      [-90, 2, 5],
    ]) {
      const end = targetRotation(current, index, count);
      expect(end - current).toBeGreaterThanOrEqual(SPIN_TURNS * 360);
      expect(end - current).toBeLessThan((SPIN_TURNS + 1) * 360);
      // O centro da opção, girado, fica no topo (0°).
      const center = (index + 0.5) * (360 / count);
      expect((((center + end) % 360) + 360) % 360).toBeCloseTo(0);
    }
  });

  it('valida as listas', () => {
    expect(validateWheelList({ name: '', options: ['a', 'b'] }, [])).toBe('nameEmpty');
    expect(validateWheelList({ name: 'jogadores', options: ['a', 'b'] }, [])).toBe('nameDuplicate');
    expect(validateWheelList({ name: 'Comida', options: ['a', 'b'] }, ['comida'])).toBe(
      'nameDuplicate',
    );
    expect(validateWheelList({ name: 'Comida', options: ['a'] }, [])).toBe('tooFewOptions');
    expect(validateWheelList({ name: 'Comida', options: ['a', ' '] }, [])).toBe('optionEmpty');
    expect(validateWheelList({ name: 'Comida', options: ['Pizza', 'pizza'] }, [])).toBe(
      'optionDuplicate',
    );
    expect(validateWheelList({ name: 'Comida', options: ['Pizza', 'Sushi'] }, [])).toBeNull();
  });
});

describe('fonte "Letras" (RF-06.14)', () => {
  it('não é uma lista e tem as 26 letras', () => {
    expect(sourceListId('letters')).toBeNull();
    expect(WHEEL_LETTERS).toHaveLength(26);
  });

  it('"Letras" é nome reservado para listas', () => {
    expect(validateWheelList({ name: 'letras', options: ['a', 'b'] }, [])).toBe('nameDuplicate');
  });
});
