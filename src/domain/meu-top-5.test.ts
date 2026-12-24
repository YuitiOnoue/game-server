import { createMatch, applyAction, removePlayerFromMatch, type MatchState } from './match';
import {
  TOP5_RETURN_MS,
  top5ExpiryDelay,
  checkTop5Items,
  createTop5,
  currentDeal,
  expireTop5,
  isTop5Order,
  nextTop5Turn,
  pendingTop5Players,
  playTop5,
  removeTop5Player,
  restartTop5Clock,
  top5MatchConfig,
  top5TurnPoints,
  type Top5Config,
} from './meu-top-5';
import { seededRandom } from './random';
import { totals } from './scoring';

const config: Top5Config = { theme: '  Fim   de semana ', seconds: 60, bonus: 'each' };
const items = (id: number) => [1, 2, 3, 4, 5].map((n) => `item ${n} de ${id}`);
const RIGHT = [4, 3, 2, 1, 0];
const TWO_RIGHT = [4, 3, 0, 2, 1];

function start(players = [1, 2, 3], change: Partial<Top5Config> = {}): MatchState {
  const created = createMatch({
    config: top5MatchConfig(),
    players,
    teams: [],
    top5: createTop5({ ...config, ...change })!,
  });
  if (!created.ok) throw new Error(created.error);
  return created.match;
}

function written(players = [1, 2, 3], change: Partial<Top5Config> = {}, seed = 1): MatchState {
  const random = seededRandom(seed);
  return players.reduce(
    (state, id) => playTop5(state, id, 0, { kind: 'write', items: items(id) }, 0, random),
    start(players, change),
  );
}

const leave = (state: MatchState, id: number) =>
  removeTop5Player(removePlayerFromMatch(state, id, `J${id}`), id, seededRandom(1));

describe('Meu top 5: itens e distribuição (TOP-01, TOP-02)', () => {
  it('limpa o tema e recusa tema vazio', () => {
    expect(createTop5(config)?.config.theme).toBe('Fim de semana');
    expect(createTop5({ ...config, theme: '  ' })).toBeNull();
  });

  it('exige cinco itens diferentes', () => {
    expect(checkTop5Items([' a ', 'b', 'c', 'd', 'e'])).toEqual({
      ok: true,
      items: ['a', 'b', 'c', 'd', 'e'],
    });
    expect(checkTop5Items(['a', 'b', 'c', 'd', ''])).toEqual({ ok: false, error: 'incomplete' });
    expect(checkTop5Items(['a', 'b', 'c', 'd'])).toEqual({ ok: false, error: 'incomplete' });
    expect(checkTop5Items(['Café', 'cafe', 'c', 'd', 'e'])).toEqual({
      ok: false,
      error: 'duplicate',
    });
  });

  it('confere se a ordem usa cada item uma vez', () => {
    expect(isTop5Order(RIGHT)).toBe(true);
    for (const bad of [
      [0, 1, 2, 3],
      [0, 0, 1, 2, 3],
      [0, 1, 2, 3, 5],
      [0, 1, 2, 3, 4.5],
    ]) {
      expect(isTop5Order(bad)).toBe(false);
    }
  });

  it('espera todos e nunca devolve os próprios itens', () => {
    const waiting = playTop5(start(), 1, 0, { kind: 'write', items: items(1) }, 0);
    expect(pendingTop5Players(waiting)).toEqual([2, 3]);
    // Enviar de novo não troca a lista.
    expect(playTop5(waiting, 1, 0, { kind: 'write', items: items(9) }, 0)).toBe(waiting);

    for (const players of [
      [1, 2],
      [1, 2, 3],
      [1, 2, 3, 4, 5],
    ]) {
      for (let seed = 0; seed < 30; seed++) {
        const { deals } = written(players, {}, seed).top5!;
        expect(deals.map((d) => d.playerId)).toEqual(players);
        expect(deals.map((d) => d.authorId).sort()).toEqual(players);
        for (const deal of deals) {
          expect(deal.authorId).not.toBe(deal.playerId);
          expect([...deal.items].sort()).toEqual(items(deal.authorId));
        }
      }
    }
  });
});

describe('Meu top 5: a vez (TOP-03, TOP-04)', () => {
  it('só quem tem a vez ordena, e os outros adivinham', () => {
    const state = written();
    expect(playTop5(state, 1, 0, { kind: 'guess', order: RIGHT }, 0)).toBe(state);
    expect(playTop5(state, 2, 0, { kind: 'rank', order: RIGHT }, 0)).toBe(state);
    expect(playTop5(state, 2, 1, { kind: 'guess', order: RIGHT }, 0)).toBe(state);
    expect(playTop5(state, 9, 0, { kind: 'guess', order: RIGHT }, 0)).toBe(state);
    expect(playTop5(state, 2, 0, { kind: 'guess', order: [0, 0, 1, 2, 3] }, 0)).toBe(state);
  });

  it('revela quando todos enviam e pontua cada acerto', () => {
    let state = written();
    // Dá para adivinhar antes de a ordem chegar; o tempo só corre depois dela.
    state = playTop5(state, 2, 0, { kind: 'guess', order: RIGHT }, 0);
    expect(state.top5!.phase).toMatchObject({ kind: 'guessing', endsAt: null });
    state = playTop5(state, 1, 0, { kind: 'rank', order: RIGHT }, 1000);
    expect(state.top5!.phase).toMatchObject({ kind: 'guessing', endsAt: 61_000 });
    state = playTop5(state, 3, 0, { kind: 'guess', order: TWO_RIGHT }, 2000);
    expect(state.top5!.phase).toMatchObject({ kind: 'reveal', points: { 1: 7, 2: 5, 3: 2 } });
    expect(totals(state.score)).toEqual({ 'p:1': 7, 'p:2': 5, 'p:3': 2 });
    expect(playTop5(state, 3, 0, { kind: 'guess', order: RIGHT }, 3000)).toBe(state);
  });

  it('com o tempo esgotado, quem não enviou fica com zero', () => {
    let state = playTop5(written(), 1, 0, { kind: 'rank', order: RIGHT }, 0);
    state = playTop5(state, 2, 0, { kind: 'guess', order: TWO_RIGHT }, 0);
    expect(expireTop5(state, 0, 59_999)).toBe(state);
    expect(expireTop5(state, 1, 60_000)).toBe(state);
    expect(expireTop5(state, 0, 60_000).top5!.phase).toMatchObject({
      kind: 'reveal',
      points: { 1: 2, 2: 2, 3: 0 },
    });
    // Sem a ordem de quem tem a vez, não há o que revelar.
    const noRanking = written();
    expect(expireTop5(noRanking, 0, 10 ** 9)).toBe(noRanking);
  });

  it('se o prazo passou com o host fora, espera uma vez pelos palpites guardados (RF-14.9)', () => {
    expect(top5ExpiryDelay(10_000, 4_000, false)).toBe(6_000);
    expect(top5ExpiryDelay(10_000, 10_050, false)).toBe(0);
    expect(top5ExpiryDelay(10_000, 60_000, false)).toBe(TOP5_RETURN_MS);
    expect(top5ExpiryDelay(10_000, 65_000, true)).toBe(0);
  });

  it('"todos acertarem" pontua só as posições que todos acertaram', () => {
    const points = (guesses: Record<number, number[]>) =>
      top5TurnPoints(RIGHT, guesses, 1, [1, 2, 3], 'all')[1];
    expect(points({ 2: RIGHT, 3: RIGHT })).toBe(5);
    expect(points({ 2: RIGHT, 3: TWO_RIGHT })).toBe(2);
    expect(points({ 2: RIGHT })).toBe(0);
    expect(top5TurnPoints(RIGHT, {}, 1, [1], 'all')).toEqual({ 1: 0 });
  });
});

describe('Meu top 5: fim e saída de jogador (TOP-05)', () => {
  const playTurn = (state: MatchState) => {
    const { turn } = state.top5!;
    const onTurn = currentDeal(state.top5!)!.playerId;
    return pendingTop5Players(state).reduce(
      (s, id) => playTop5(s, id, turn, { kind: id === onTurn ? 'rank' : 'guess', order: RIGHT }, 0),
      state,
    );
  };

  it('cada vez é uma rodada, e a última encerra com um desfazer para a revelação', () => {
    let state = written();
    expect(nextTop5Turn(state, 0)).toBe(state);
    state = playTurn(state);
    state = nextTop5Turn(state, 0);
    // Toque duplo não pula a próxima vez.
    expect(nextTop5Turn(state, 0)).toBe(state);
    state = nextTop5Turn(playTurn(state), 1);
    const last = playTurn(state);
    const finished = nextTop5Turn(last, 2);
    expect(finished.status).toBe('finished');
    expect(finished.result).toEqual({ winners: ['p:1', 'p:2', 'p:3'], draw: true });
    expect(totals(finished.score)).toEqual({ 'p:1': 20, 'p:2': 20, 'p:3': 20 });
    expect(applyAction(finished, { type: 'undo' })).toEqual({ ...last, undo: null });
  });

  it('desfazer um "Encerrar" no meio recomeça o tempo', () => {
    const state = playTop5(written(), 1, 0, { kind: 'rank', order: RIGHT }, 0);
    const back = applyAction(applyAction(state, { type: 'finish' }), { type: 'undo' });
    expect(restartTop5Clock(back, 500_000).top5!.phase).toMatchObject({ endsAt: 560_000 });
    const writing = start();
    expect(restartTop5Clock(writing, 0)).toBe(writing);
  });

  it('quem sai na escrita não trava o grupo', () => {
    let state = start();
    state = playTop5(state, 1, 0, { kind: 'write', items: items(1) }, 0);
    state = playTop5(state, 2, 0, { kind: 'write', items: items(2) }, 0);
    expect(leave(state, 3).top5!.deals.map((d) => d.playerId)).toEqual([1, 2]);
  });

  it('quem sai na adivinhação perde a vez futura e não é mais esperado', () => {
    let state = playTop5(written(), 1, 0, { kind: 'rank', order: RIGHT }, 0);
    state = playTop5(state, 2, 0, { kind: 'guess', order: RIGHT }, 0);
    state = leave(state, 3);
    expect(state.top5!.deals.map((d) => d.playerId)).toEqual([1, 2]);
    expect(state.top5!.phase).toMatchObject({ kind: 'reveal', points: { 1: 5, 2: 5 } });
  });

  it('se quem tem a vez sai, a vez é pulada sem virar rodada', () => {
    let state = leave(written(), 1);
    expect(state.top5!.phase).toEqual({ kind: 'skipped' });
    state = nextTop5Turn(state, 0);
    expect(currentDeal(state.top5!)!.playerId).toBe(2);
    expect(state.score.rounds).toHaveLength(1);
  });
});
