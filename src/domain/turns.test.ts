import { seededRandom } from './random';
import {
  turnPlayers,
  addPlayerToTurns,
  createTurnState,
  currentTurn,
  eliminate,
  passTurn,
  removePlayerFromTurns,
  reverseDirection,
  roundLength,
  shuffleOrder,
  skipTurn,
  upcomingTurns,
  type TurnState,
} from './turns';

const byPlayer = (players: number[]) => createTurnState({ unit: 'player', players, teams: [] });
const who = (s: TurnState) => currentTurn(s).player;
const pass = (s: TurnState, n: number) => {
  for (let i = 0; i < n; i++) s = passTurn(s);
  return s;
};

describe('turnos por jogador', () => {
  it('roda em ordem circular (RF-03.2)', () => {
    const s = byPlayer([1, 2, 3]);
    expect(who(s)).toBe(1);
    expect([1, 2, 3, 4].map((n) => who(pass(s, n)))).toEqual([2, 3, 1, 2]);
  });

  it('aceita ordem inicial manual (RF-03.4)', () => {
    const s = createTurnState({ unit: 'player', players: [1, 2, 3], teams: [], order: [3, 1, 2] });
    expect(who(s)).toBe(3);
    expect(who(passTurn(s))).toBe(1);
  });

  it('sorteia a ordem inicial mantendo os mesmos jogadores', () => {
    const s = shuffleOrder(byPlayer([1, 2, 3, 4, 5]), seededRandom(7));
    expect([...s.order].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(s.current).toBe(0);
  });

  it('inverte o sentido (RF-03.3)', () => {
    const s = reverseDirection(passTurn(byPlayer([1, 2, 3])));
    expect(who(s)).toBe(2);
    expect(who(passTurn(s))).toBe(1);
    expect(who(pass(s, 2))).toBe(3);
  });

  it('quem tem a vez pode pular e não joga (RF-03.3)', () => {
    const s = skipTurn(byPlayer([1, 2, 3]));
    expect(who(s)).toBe(2);
    expect(s.turnNumber).toBe(1);
  });

  it('elimina quem tem a vez e passa para o próximo (RF-03.3)', () => {
    let s = eliminate(passTurn(byPlayer([1, 2, 3])));
    expect(s.order).toEqual([1, 3]);
    expect(s.eliminated).toEqual([2]);
    expect(who(s)).toBe(3);
    s = eliminate(reverseDirection(byPlayer([1, 2, 3])));
    expect(who(s)).toBe(3);
  });

  it('elimina outro jogador sem tirar a vez de quem joga', () => {
    const s = eliminate(pass(byPlayer([1, 2, 3, 4]), 2), 1);
    expect(who(s)).toBe(3);
    expect(who(passTurn(s))).toBe(4);
    expect(who(pass(s, 2))).toBe(2);
  });

  it('jogador que sai no meio sai da ordem; quem chega entra no fim da volta (RF-01.7)', () => {
    let s = passTurn(byPlayer([1, 2, 3]));
    s = removePlayerFromTurns(s, 2);
    expect(who(s)).toBe(3);
    s = addPlayerToTurns(s, 9);
    expect(who(s)).toBe(3);
    expect([1, 2, 3].map((n) => who(pass(s, n)))).toEqual([1, 9, 3]);
  });
});

describe('turnos por time', () => {
  const teams = [
    [1, 2],
    [3, 4, 5],
  ];

  it('alterna entre os times (RF-03.5)', () => {
    const s = createTurnState({ unit: 'team', players: [1, 2, 3, 4, 5], teams });
    expect(currentTurn(s)).toEqual({ team: 0, player: null });
    expect(currentTurn(passTurn(s))).toEqual({ team: 1, player: null });
  });

  it('com rodízio interno, roda o jogador dentro de cada time (RF-03.5)', () => {
    const s = createTurnState({ unit: 'teamRotation', players: [1, 2, 3, 4, 5], teams });
    const seq = [0, 1, 2, 3, 4, 5, 6].map((n) => currentTurn(pass(s, n)));
    expect(seq.map((t) => t.player)).toEqual([1, 3, 2, 4, 1, 5, 2]);
    expect(seq.map((t) => t.team)).toEqual([0, 1, 0, 1, 0, 1, 0]);
  });

  it('eliminar no rodízio tira o jogador do time e passa a vez ao outro time', () => {
    let s = createTurnState({ unit: 'teamRotation', players: [1, 2, 3, 4, 5], teams });
    s = eliminate(passTurn(s)); // elimina 3
    expect(s.members[1]).toEqual([4, 5]);
    expect(currentTurn(s)).toEqual({ team: 0, player: 2 });
    expect(currentTurn(passTurn(s))).toEqual({ team: 1, player: 4 });
  });

  it('time sem jogadores sai da ordem', () => {
    let s = createTurnState({ unit: 'teamRotation', players: [1, 2, 3], teams: [[1], [2], [3]] });
    s = eliminate(s);
    expect(s.order).toEqual([1, 2]);
    expect(currentTurn(s)).toEqual({ team: 1, player: 2 });
  });

  it('quem chega entra no fim do time escolhido', () => {
    const s = addPlayerToTurns(
      createTurnState({ unit: 'teamRotation', players: [1, 2, 3, 4, 5], teams }),
      9,
      0,
    );
    expect(s.members[0]).toEqual([1, 2, 9]);
  });
});

describe('ordem a partir da vez (RF-03.9)', () => {
  it('começa em quem tem a vez e segue o sentido atual', () => {
    const s = pass(byPlayer([1, 2, 3, 4]), 1);
    expect(upcomingTurns(s).map((t) => t.player)).toEqual([2, 3, 4, 1]);
    expect(upcomingTurns(reverseDirection(s)).map((t) => t.player)).toEqual([2, 1, 4, 3]);
  });

  it('não mostra eliminados', () => {
    const s = eliminate(byPlayer([1, 2, 3]));
    expect(upcomingTurns(s).map((t) => t.player)).toEqual([2, 3]);
  });

  it('no rodízio interno mostra o jogador da vez de cada time', () => {
    const teams = [
      [1, 2],
      [3, 4, 5],
    ];
    const s = pass(createTurnState({ unit: 'teamRotation', players: [1, 2, 3, 4, 5], teams }), 1);
    expect(upcomingTurns(s)).toEqual([
      { team: 1, player: 3 },
      { team: 0, player: 2 },
    ]);
  });

  it('sem turno, a ordem fica vazia', () => {
    expect(upcomingTurns(createTurnState({ unit: 'none', players: [1], teams: [] }))).toEqual([]);
  });
});

describe('tamanho da rodada (RF-03.10)', () => {
  it('uma vez por posição, e no rodízio o maior time define', () => {
    expect(roundLength(createTurnState({ unit: 'player', players: [1, 2, 3], teams: [] }))).toBe(3);
    expect(roundLength(createTurnState({ unit: 'team', players: [], teams: [[1, 2], [3]] }))).toBe(
      2,
    );
    expect(
      roundLength(createTurnState({ unit: 'teamRotation', players: [], teams: [[1, 2, 4], [3]] })),
    ).toBe(6);
    expect(roundLength(createTurnState({ unit: 'none', players: [1], teams: [] }))).toBe(0);
  });
});

test('jogadores da partida incluem os eliminados e os de todos os times (RF-14.5)', () => {
  const solo = createTurnState({ unit: 'player', players: [1, 2, 3], teams: [] });
  expect(turnPlayers({ ...solo, order: [1, 3], eliminated: [2] })).toEqual([1, 3, 2]);
  const teams = [[1, 2], [3]];
  expect(turnPlayers(createTurnState({ unit: 'team', players: [], teams }))).toEqual([1, 2, 3]);
});

it('RF-21 · quem entra após a última eliminação assume a vez', () => {
  const empty = eliminate(byPlayer([1]));
  expect(who(addPlayerToTurns(empty, 2))).toBe(2);
});
