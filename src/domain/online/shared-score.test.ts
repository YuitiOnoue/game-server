import { applyAction, createMatch } from '../match';
import { FREE_MATCH_CONFIG } from '../preset';
import type { MatchConfig } from '../match';
import { lerTelaConvidado } from './lobby';
import { pintarPlacar, sharedMatchView, type SharedScoreView } from './shared-score';

it('mostra vez, pontos e tempo sem transportar o estado interno da partida (RF-14.14)', () => {
  const created = createMatch({ config: FREE_MATCH_CONFIG, players: [1, 2], teams: [] });
  if (!created.ok) throw new Error(created.error);
  let state = applyAction(created.match, { type: 'addPoints', key: 'p:1', delta: 2 });
  state = applyAction(state, { type: 'pass' });
  const names = { 1: 'Ana', 2: 'Bia' };
  expect(sharedMatchView(state, 1, 'Mesa', names, { endsAt: 10_000 }, 9_500)).toEqual({
    tela: 'partida-compartilhada',
    title: 'Mesa',
    turn: 'Bia',
    turnOwner: 'other',
    next: { name: 'Ana', owner: 'you' },
    ownKey: 'p:1',
    scores: [
      { key: 'p:1', name: 'Ana', points: 2 },
      { key: 'p:2', name: 'Bia', points: 0 },
    ],
    timer: { remainingMs: 500, endsAt: 10_000 },
  });
  expect(sharedMatchView(state, 1, 'Mesa', names, { endsAt: 10_000 }, 11_000).timer).toEqual({
    remainingMs: 0,
    endsAt: 10_000,
  });
  expect(sharedMatchView(state, 1, 'Mesa', names, { leftMs: 600 }, 99_000).timer).toEqual({
    remainingMs: 600,
    endsAt: null,
  });
});

it('põe a cor de cada jogador no placar, e a do time fica por conta da chave (RF-01.15)', () => {
  const view: SharedScoreView = {
    tela: 'impostor-placar',
    scores: [
      { key: '1', name: 'Ana', points: 2 },
      { key: 'p:2', name: 'Bia', points: 1 },
      { key: 't:0', name: 'Time 1', points: 0 },
      { key: 'p:9', name: 'Saiu', points: 0 },
    ],
  };
  const pintada = pintarPlacar(view, (id) => ({ 0: 7, 1: 3, 2: 4 })[id]);
  expect(pintada.scores.map(({ cor }) => cor)).toEqual([3, 4, undefined, undefined]);
  expect(lerTelaConvidado(pintada)).toEqual(pintada);
});

it('aceita as projeções públicas e descarta campos que não são do placar', () => {
  const scores = [{ key: '1', name: 'Ana', points: 2 }];
  expect(lerTelaConvidado({ tela: 'impostor-placar', scores, palavra: 'segredo' })).toEqual({
    tela: 'impostor-placar',
    scores,
  });
  const comNome = { tela: 'impostor-placar', scores, nome: 'Ana', cor: 2, erro: 'X' };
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

describe('de quem é a vez para cada convidado (RF-14.14)', () => {
  const names = { 1: 'Ana', 2: 'Bia', 3: 'Caio', 4: 'Davi' };
  const viewFor = (viewer: number, config: Partial<MatchConfig>, teams: number[][] = []) => {
    const created = createMatch({
      config: { ...FREE_MATCH_CONFIG, ...config },
      players: [1, 2, 3, 4],
      teams,
    });
    if (!created.ok) throw new Error(created.error);
    return sharedMatchView(created.match, viewer, 'Mesa', names, null, 0);
  };
  const teams = [
    [1, 2],
    [3, 4],
  ];
  const teamScoring = { ...FREE_MATCH_CONFIG.scoring, by: 'team' as const };

  it('na vez por jogador, avisa só quem joga e quem é o próximo', () => {
    expect(viewFor(1, {})).toMatchObject({
      turnOwner: 'you',
      next: { name: 'Bia', owner: 'other' },
    });
    expect(viewFor(2, {})).toMatchObject({ turnOwner: 'other', next: { owner: 'you' } });
    // Quem entrou na sessão depois do começo acompanha sem linha própria.
    const outsider = viewFor(9, {});
    expect(outsider.turnOwner).toBe('other');
    expect(outsider).not.toHaveProperty('ownKey');
  });

  it('na vez por time, avisa o time inteiro e marca a linha do time', () => {
    const config = { turnUnit: 'team' as const, scoring: teamScoring };
    for (const viewer of [1, 2]) {
      expect(viewFor(viewer, config, teams)).toMatchObject({ turnOwner: 'team', ownKey: 't:0' });
    }
    expect(viewFor(3, config, teams)).toMatchObject({
      turnOwner: 'other',
      next: { name: 'Time 2', owner: 'team' },
      ownKey: 't:1',
    });
  });

  it('no rodízio interno, avisa só o jogador da vez', () => {
    const config = { turnUnit: 'teamRotation' as const, scoring: teamScoring };
    expect(viewFor(1, config, teams).turnOwner).toBe('you');
    expect(viewFor(2, config, teams)).toMatchObject({ turnOwner: 'other', ownKey: 't:0' });
  });

  it('não envia o próximo com a ordem oculta (RF-03.9) nem sem turno (RF-03.8)', () => {
    expect(viewFor(1, { orderView: 'hidden' })).not.toHaveProperty('next');
    expect(viewFor(1, { orderView: 'all' })).toHaveProperty('next');
    const semTurno = viewFor(1, { turnUnit: 'none' });
    expect(semTurno).toMatchObject({ turn: '', turnOwner: 'other', ownKey: 'p:1' });
    expect(semTurno).not.toHaveProperty('next');
  });

  it('lê a tela enviada e aceita a de um host com app anterior', () => {
    const view = viewFor(1, {});
    expect(lerTelaConvidado({ ...view })).toEqual(view);
    const { turnOwner, next, ownKey, ...old } = view;
    expect([turnOwner, next?.name, ownKey]).toEqual(['you', 'Bia', 'p:1']);
    expect(lerTelaConvidado(old)).toEqual(old);
    expect(lerTelaConvidado({ ...old, turnOwner: 'x', next: { name: 1 }, ownKey: 2 })).toEqual(old);
  });
});
