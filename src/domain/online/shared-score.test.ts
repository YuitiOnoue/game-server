import { applyAction, createMatch } from '../match';
import { FREE_MATCH_CONFIG } from '../preset';
import { lerTelaConvidado } from './lobby';
import { sharedMatchView } from './shared-score';

it('mostra vez, pontos e tempo sem transportar o estado interno da partida (RF-14.14)', () => {
  const created = createMatch({ config: FREE_MATCH_CONFIG, players: [1, 2], teams: [] });
  if (!created.ok) throw new Error(created.error);
  let state = applyAction(created.match, { type: 'addPoints', key: 'p:1', delta: 2 });
  state = applyAction(state, { type: 'pass' });
  const names = { 1: 'Ana', 2: 'Bia' };
  expect(sharedMatchView(state, 'Mesa', names, { endsAt: 10_000 }, 9_500)).toEqual({
    tela: 'partida-compartilhada',
    title: 'Mesa',
    turn: 'Bia',
    scores: [
      { key: 'p:1', name: 'Ana', points: 2 },
      { key: 'p:2', name: 'Bia', points: 0 },
    ],
    timer: { remainingMs: 500, endsAt: 10_000 },
  });
  expect(sharedMatchView(state, 'Mesa', names, { endsAt: 10_000 }, 11_000).timer).toEqual({
    remainingMs: 0,
    endsAt: 10_000,
  });
  expect(sharedMatchView(state, 'Mesa', names, { leftMs: 600 }, 99_000).timer).toEqual({
    remainingMs: 600,
    endsAt: null,
  });
});

it('aceita as projeções públicas e descarta campos que não são do placar', () => {
  const scores = [{ key: '1', name: 'Ana', points: 2 }];
  expect(lerTelaConvidado({ tela: 'impostor-placar', scores, palavra: 'segredo' })).toEqual({
    tela: 'impostor-placar',
    scores,
  });
  const comNome = { tela: 'impostor-placar', scores, nome: 'Ana', erro: 'X' };
  expect(lerTelaConvidado(comNome)).toEqual(comNome);
  expect(
    lerTelaConvidado({ tela: 'impostor-placar', scores: [{ key: '1', name: 'Ana', points: NaN }] }),
  ).toBeNull();
  expect(
    lerTelaConvidado({
      tela: 'partida-compartilhada',
      title: 'Mesa',
      turn: 'Bia',
      scores,
      timer: { remainingMs: -1, endsAt: 10_000 },
    }),
  ).toBeNull();
});
