import { applyAction, createMatch, type MatchState } from '../match';
import { createTop5, playTop5, top5MatchConfig, type Top5Recipient } from '../meu-top-5';
import { seededRandom } from '../random';
import { lerTelaConvidado } from './lobby';
import { readTop5Message, top5Message, top5View } from './meu-top-5';

const NAMES: Record<number, string> = { 1: 'Ana', 2: 'Bruno', 3: 'Carla' };
const personOf = (id: number) => ({ nome: NAMES[id], cor: id });
const items = (id: number) => ['a', 'b', 'c', 'd', 'e'].map((l) => `${l}${id}`);
const ORDER = [2, 0, 1, 4, 3];
const view = (state: MatchState, id: number, now = 0) => top5View(7, state, id, personOf, now);

function game(recipient?: Top5Recipient): MatchState {
  const created = createMatch({
    config: top5MatchConfig(),
    players: [1, 2, 3],
    teams: [],
    top5: createTop5({ theme: 'Comidas', seconds: 60, bonus: 'each', recipient }, [1, 2, 3])!,
  });
  if (!created.ok) throw new Error(created.error);
  return created.match;
}

const written = () =>
  [1, 2, 3].reduce(
    (s, id) => playTop5(s, id, 0, { kind: 'write', items: items(id) }, 0, seededRandom(2)),
    game(),
  );

/** Toda tela passa pela sala e volta igual no aparelho do convidado. */
const roundTrip = (state: MatchState, now = 0) => {
  for (const id of [1, 2, 3]) {
    const sent = view(state, id, now);
    expect(lerTelaConvidado(JSON.parse(JSON.stringify(sent)))).toEqual(sent);
  }
};

describe('Meu top 5 nos aparelhos (RF-14.8, RF-14.13)', () => {
  it('cada fase chega inteira ao convidado, e quem não joga fica no lobby', () => {
    let state = game();
    roundTrip(state);
    expect(view(state, 9)).toBeNull();
    state = written();
    roundTrip(state);
    state = playTop5(state, 1, 0, { kind: 'rank', order: ORDER }, 0);
    roundTrip(state, 5000);
    expect(view(state, 2, 5000)!.phase).toMatchObject({ kind: 'guess', remainingMs: 55_000 });
    state = playTop5(state, 2, 0, { kind: 'guess', order: ORDER }, 0);
    state = playTop5(state, 3, 0, { kind: 'guess', order: [2, 0, 1, 3, 4] }, 0);
    roundTrip(state);
    expect(view(state, 3)!.phase).toMatchObject({ kind: 'reveal', hits: 3 });
    expect(view(state, 1)!.phase).toMatchObject({ guess: null, hits: null });
    state = applyAction(state, { type: 'finish' });
    roundTrip(state);
    expect(view(state, 3)).toMatchObject({ onTurn: null, phase: { kind: 'end' } });
  });

  it('quem escreve só vê para quem é quando a configuração mostra (TOP-01.6)', () => {
    expect(view(game(), 1)!.phase).toEqual({ kind: 'write', recipient: null });
    const state = game('order');
    roundTrip(state);
    expect(view(state, 1)!.phase).toEqual({ kind: 'write', recipient: { nome: 'Bruno', cor: 2 } });
    // Host com app anterior não manda o campo; dado fora do formato é recusado.
    const sent = JSON.parse(JSON.stringify(view(state, 1)));
    expect(lerTelaConvidado({ ...sent, phase: { kind: 'write' } })).toMatchObject({
      phase: { kind: 'write', recipient: null },
    });
    expect(lerTelaConvidado({ ...sent, phase: { kind: 'write', recipient: 3 } })).toBeNull();
  });

  it('quem tem a vez vê o tempo desde o início (TOP-03.3)', () => {
    expect(view(written(), 1, 5000)!.phase).toMatchObject({ kind: 'rank', remainingMs: 55_000 });
  });

  it('a ordem de quem tem a vez não vai para ninguém antes da revelação', () => {
    const before = written();
    const after = playTop5(before, 1, 0, { kind: 'rank', order: ORDER }, 0);
    for (const id of [2, 3]) {
      const { phase } = view(after, id)!;
      expect(Object.keys(phase).sort()).toEqual(['items', 'kind', 'remainingMs']);
      expect(phase).toMatchObject({ items: before.top5!.deals[0].items });
    }
    expect(view(after, 1)!.phase).toEqual({ kind: 'sent', remainingMs: 60_000 });
  });

  it('lê as jogadas e recusa dados fora do formato', () => {
    const base = view(written(), 2)!;
    for (const action of [
      { kind: 'write' as const, items: items(2) },
      { kind: 'rank' as const, order: ORDER },
      { kind: 'guess' as const, order: ORDER },
    ]) {
      const message = top5Message(base, action);
      expect(readTop5Message(JSON.parse(JSON.stringify(message)))).toEqual(message);
    }
    const bad = (action: unknown) =>
      readTop5Message({ acao: 'meu-top-5', matchId: 7, turn: 0, action });
    for (const action of [
      null,
      { kind: 'write', items: ['a'] },
      { kind: 'write', items: [1, 2, 3, 4, 5] },
      { kind: 'guess', order: [0, 1, 2, 3] },
      { kind: 'guess', order: ['0', '1', '2', '3', '4'] },
      { kind: 'reveal' },
    ]) {
      expect(bad(action)).toBeNull();
    }
    expect(readTop5Message({ acao: 'outro' })).toBeNull();
  });

  it('recusa telas fora do formato', () => {
    const good = JSON.parse(JSON.stringify(view(written(), 2)));
    expect(lerTelaConvidado({ ...good, phase: { kind: 'guess', items: ['a'] } })).toBeNull();
    expect(lerTelaConvidado({ ...good, onTurn: {} })).toBeNull();
    expect(lerTelaConvidado({ ...good, turn: -1 })).toBeNull();
    expect(lerTelaConvidado({ ...good, phase: { kind: 'end', placement: [{}] } })).toBeNull();
  });
});
