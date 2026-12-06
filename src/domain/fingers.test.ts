import {
  fingersChanged,
  fingersTick,
  HOLD_MS,
  holdProgress,
  INITIAL_FINGERS,
  type FingersState,
} from './fingers';
import { seededRandom } from './random';

describe('dedos na tela (RF-13)', () => {
  it('só começa a contar com 2 ou mais dedos (RF-13.3)', () => {
    expect(fingersChanged(INITIAL_FINGERS, ['a'], 0)).toEqual({ phase: 'waiting' });
    expect(fingersChanged(INITIAL_FINGERS, ['a', 'b'], 100)).toEqual({
      phase: 'counting',
      startedAt: 100,
      ids: ['a', 'b'],
    });
  });

  it('recomeça a contagem quando um dedo entra ou sai (RF-13.4)', () => {
    let state = fingersChanged(INITIAL_FINGERS, ['a', 'b'], 0);
    // Mesmo conjunto (ex.: dedo se mexeu) não recomeça.
    expect(fingersChanged(state, ['b', 'a'], 500)).toBe(state);
    state = fingersChanged(state, ['a', 'b', 'c'], 1000);
    expect(state).toMatchObject({ startedAt: 1000 });
    expect(holdProgress(state, 2500)).toBe(0.5);
    expect(fingersChanged(state, ['a'], 1200)).toEqual({ phase: 'waiting' });
  });

  it('numera em ordem aleatória depois de 3 segundos (RF-13.3)', () => {
    const counting = fingersChanged(INITIAL_FINGERS, ['a', 'b', 'c'], 0);
    expect(fingersTick(counting, HOLD_MS - 1, seededRandom(1))).toBe(counting);
    const done = fingersTick(counting, HOLD_MS, seededRandom(1));
    expect(done.phase).toBe('done');
    const numbers = (done as Extract<FingersState, { phase: 'done' }>).numbers;
    expect(Object.keys(numbers).sort()).toEqual(['a', 'b', 'c']);
    expect(Object.values(numbers).sort()).toEqual([1, 2, 3]);
  });

  it('a ordem varia entre sorteios', () => {
    const counting = fingersChanged(INITIAL_FINGERS, ['a', 'b', 'c', 'd'], 0);
    const firsts = new Set<string>();
    const random = seededRandom(7);
    for (let i = 0; i < 50; i++) {
      const done = fingersTick(counting, HOLD_MS, random) as Extract<
        FingersState,
        { phase: 'done' }
      >;
      firsts.add(Object.entries(done.numbers).find(([, n]) => n === 1)![0]);
    }
    expect(firsts.size).toBe(4);
  });

  it('trava os números mesmo depois que todos tiram os dedos (RF-13.7)', () => {
    const done = fingersTick(
      fingersChanged(INITIAL_FINGERS, ['a', 'b'], 0),
      HOLD_MS,
      seededRandom(2),
    );
    expect(fingersChanged(done, ['a'], HOLD_MS + 10)).toBe(done);
    expect(fingersChanged(done, ['a', 'b', 'c'], HOLD_MS + 10)).toBe(done);
    expect(fingersChanged(done, [], HOLD_MS + 20)).toBe(done);
    expect(fingersChanged(done, ['c', 'd'], HOLD_MS + 30)).toBe(done);
  });
});
