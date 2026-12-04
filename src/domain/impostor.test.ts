import {
  answerGuess,
  applyVote,
  canOfferImpostor,
  checkWinner,
  confirmReveal,
  dismissNotice,
  drawStarter,
  createGame,
  DEFAULT_IMPOSTOR_CONFIG,
  drawImpostors,
  formatSeconds,
  guessDuringRound,
  maxImpostors,
  nextToReveal,
  normalizeConfig,
  participantsOf,
  prepareWord,
  revealFor,
  validateConfig,
  winnersOf,
  winReasonText,
  type ImpostorConfig,
  type ImpostorGame,
} from './impostor';
import { seededRandom } from './random';

const PLAYERS = [1, 2, 3, 4, 5, 6, 7];
const master: ImpostorConfig = { ...DEFAULT_IMPOSTOR_CONFIG, masterId: 1 };
const multi: ImpostorConfig = { ...master, length: 'multi', impostorCount: 2 };
const word = { text: 'Praia', hint: 'Verão', authorId: null };
const rnd = seededRandom(7);

function start(config: ImpostorConfig, players = PLAYERS, seed = 1): ImpostorGame {
  const created = createGame({ config, players, word, random: seededRandom(seed) });
  if (!created.ok) throw new Error(created.error);
  return created.game;
}

/** Partida já na rodada de dicas, com os impostores escolhidos à mão. */
function inRound(config: ImpostorConfig, impostors: number[], players = PLAYERS): ImpostorGame {
  let game = { ...start(config, players), impostors };
  while (game.phase === 'distribution') game = confirmReveal(game, rnd);
  return game;
}

describe('configuração (IMP-01)', () => {
  it('o mestre não participa (IMP-01.1)', () => {
    expect(participantsOf(PLAYERS, master)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(participantsOf(PLAYERS, { ...master, wordSource: 'players' })).toEqual(PLAYERS);
  });

  it('impostores sempre menos que inocentes (IMP-01.2)', () => {
    expect(maxImpostors(3)).toBe(1);
    expect(maxImpostors(4)).toBe(1);
    expect(maxImpostors(5)).toBe(2);
    expect(maxImpostors(6)).toBe(2);
    expect(maxImpostors(7)).toBe(3);
  });

  it('exige mestre e 3 participantes sem contar o mestre (IMP-01.8)', () => {
    expect(validateConfig(DEFAULT_IMPOSTOR_CONFIG, PLAYERS)).toBe('missingMaster');
    expect(validateConfig({ ...master, masterId: 99 }, PLAYERS)).toBe('missingMaster');
    expect(validateConfig(master, [1, 2, 3])).toBe('tooFewParticipants');
    expect(validateConfig(master, [1, 2, 3, 4])).toBeNull();
    expect(canOfferImpostor(2)).toBe(false);
    expect(canOfferImpostor(3)).toBe(true);
  });

  it('recusa impostores demais no modo várias rodadas', () => {
    expect(validateConfig({ ...multi, impostorCount: 3 }, PLAYERS)).toBe('tooManyImpostors');
    expect(validateConfig(multi, PLAYERS)).toBeNull();
  });

  it('rodada única tem sempre 1 impostor (IMP-01.10)', () => {
    const game = start({ ...master, impostorCount: 3 });
    expect(game.impostors).toHaveLength(1);
    expect(game.config.impostorCount).toBe(1);
  });

  it('ajusta a configuração salva aos jogadores atuais (IMP-01.9)', () => {
    const saved = { ...multi, masterId: 99, impostorCount: 5, timer: { enabled: true, seconds: 5 } };
    const config = normalizeConfig(saved, PLAYERS);
    expect(config.masterId).toBeNull();
    expect(config.impostorCount).toBe(3);
    expect(config.timer.seconds).toBe(30);
    expect(normalizeConfig(null, PLAYERS)).toEqual(DEFAULT_IMPOSTOR_CONFIG);
  });
});

it('formata a duração do timer', () => {
  expect(formatSeconds(120)).toBe('2:00');
  expect(formatSeconds(90)).toBe('1:30');
  expect(formatSeconds(5)).toBe('0:05');
});

describe('palavra (IMP-03.4)', () => {
  it('limpa espaços e exige palavra', () => {
    expect(prepareWord(master, '  Praia   do  Sol ', ' Verão ')).toEqual({
      ok: true,
      word: { text: 'Praia do Sol', hint: 'Verão', authorId: null },
    });
    expect(prepareWord(master, '  ', 'x')).toEqual({ ok: false, error: 'emptyWord' });
  });

  it('dica obrigatória só quando o impostor a recebe (IMP-01.3)', () => {
    expect(prepareWord(master, 'Praia', '')).toEqual({ ok: false, error: 'emptyHint' });
    expect(prepareWord({ ...master, impostorGetsHint: false }, 'Praia', '').ok).toBe(true);
  });
});

describe('distribuição secreta (IMP-02)', () => {
  it('sorteia impostores entre os participantes, nunca o mestre', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const game = start(multi, PLAYERS, seed);
      expect(game.impostors).toHaveLength(2);
      expect(game.impostors).not.toContain(1);
    }
  });

  it('o autor da palavra nunca é impostor (IMP-03.3)', () => {
    for (let seed = 1; seed <= 50; seed++) {
      expect(drawImpostors([1, 2, 3], 1, seededRandom(seed), 2)).not.toContain(2);
    }
  });

  it('sorteio varia com a semente', () => {
    const drawn = new Set<number>();
    for (let seed = 1; seed <= 50; seed++) drawn.add(drawImpostors([1, 2, 3, 4], 1, seededRandom(seed))[0]);
    expect(drawn.size).toBe(4);
  });

  it('passa por cada participante na ordem e depois começa a rodada', () => {
    let game = start(master);
    const seen: number[] = [];
    while (game.phase === 'distribution') {
      seen.push(nextToReveal(game)!);
      game = confirmReveal(game, rnd);
    }
    expect(seen).toEqual([2, 3, 4, 5, 6, 7]);
    expect(game.phase).toBe('round');
    expect(nextToReveal(game)).toBeNull();
    expect(confirmReveal(game, rnd)).toBe(game);
  });

  it('inocente vê a palavra; impostor vê só a dica, se ligada', () => {
    const game = { ...start(master), impostors: [3] };
    expect(revealFor(game, 2)).toEqual({ role: 'innocent', word: 'Praia' });
    expect(revealFor(game, 3)).toEqual({ role: 'impostor', hint: 'Verão' });
    const noHint = { ...game, config: { ...game.config, impostorGetsHint: false } };
    expect(revealFor(noHint, 3)).toEqual({ role: 'impostor', hint: null });
  });

  it('o estado é serializável em JSON (IMP-08.1)', () => {
    const game = start(multi);
    expect(JSON.parse(JSON.stringify(game))).toEqual(game);
  });
});

describe('rodada única (IMP-06.6)', () => {
  it('eliminar o impostor: inocentes vencem se ele errar a palavra', () => {
    let game = applyVote(inRound(master, [3]), 3, rnd);
    expect(game.phase).toBe('guess');
    game = answerGuess(game, false, rnd);
    expect(game.result).toEqual({ winner: 'innocents', reason: 'allImpostorsEliminated' });
  });

  it('eliminar o impostor: impostor vence se acertar a palavra', () => {
    const game = answerGuess(applyVote(inRound(master, [3]), 3, rnd), true, rnd);
    expect(game.result).toEqual({ winner: 'impostors', reason: 'wordGuessed', guesserId: 3 });
  });

  it('sem palpite, eliminar o impostor encerra com vitória dos inocentes', () => {
    const game = applyVote(inRound({ ...master, impostorCanGuess: false }, [3]), 3, rnd);
    expect(game.result?.winner).toBe('innocents');
  });

  it('eliminar inocente ou ninguém: o impostor escapou', () => {
    const round = inRound(master, [3]);
    expect(applyVote(round, 2, rnd).result).toEqual({ winner: 'impostors', reason: 'impostorEscaped' });
    expect(applyVote(round, null, rnd).result).toEqual({ winner: 'impostors', reason: 'impostorEscaped' });
  });

  it('palpite durante a rodada: errar elimina e os inocentes vencem (IMP-04.5)', () => {
    const round = inRound(master, [3]);
    const wrong = guessDuringRound(round, 3, false, rnd);
    expect(wrong.ok && wrong.game.result?.winner).toBe('innocents');
    const right = guessDuringRound(round, 3, true, rnd);
    expect(right.ok && right.game.result).toEqual({ winner: 'impostors', reason: 'wordGuessed', guesserId: 3 });
  });
});

describe('várias rodadas (IMP-06.1, IMP-06.2)', () => {
  it('eliminar um impostor quando há outro não encerra', () => {
    let game = applyVote(inRound(multi, [3, 5]), 3, rnd);
    game = answerGuess(game, false, rnd);
    expect(game.phase).toBe('round');
    expect(game.round).toBe(2);
    game = answerGuess(applyVote(game, 5, rnd), false, rnd);
    expect(game.result).toEqual({ winner: 'innocents', reason: 'allImpostorsEliminated' });
  });

  it('impostores vencem ao empatar em número com os inocentes', () => {
    // 6 participantes, 2 impostores: eliminar 2 inocentes deixa 2 x 2.
    let game = applyVote(inRound(multi, [3, 5]), 2, rnd);
    expect(game.phase).toBe('round');
    game = applyVote(game, 4, rnd);
    expect(game.result).toEqual({ winner: 'impostors', reason: 'impostorsOutnumber' });
  });

  it('ninguém eliminado: nova rodada', () => {
    const game = applyVote(inRound(multi, [3, 5]), null, rnd);
    expect(game.phase).toBe('round');
    expect(game.round).toBe(2);
    expect(game.eliminated).toEqual([]);
  });

  it('palpite durante a rodada confere se é impostor (IMP-04.5)', () => {
    const round = inRound(multi, [3, 5]);
    expect(guessDuringRound(round, 2, true, rnd)).toEqual({ ok: false, error: 'notImpostor' });
    const wrong = guessDuringRound(round, 3, false, rnd);
    expect(wrong.ok && wrong.game.eliminated).toEqual([3]);
    expect(wrong.ok && wrong.game.phase).toBe('round');
    const off = inRound({ ...multi, impostorCanGuess: false }, [3, 5]);
    expect(guessDuringRound(off, 3, true, rnd)).toEqual({ ok: false, error: 'notAllowed' });
  });

  it('checkWinner olha só quem está no jogo', () => {
    expect(checkWinner(inRound(multi, [3, 5]))).toBeNull();
  });
});

describe('resultado (IMP-06.3, IMP-06.5)', () => {
  it('todos do lado vencedor vencem, inclusive eliminados', () => {
    let game = applyVote(inRound(multi, [3, 5]), 3, rnd);
    game = answerGuess(game, false, rnd);
    game = answerGuess(applyVote(game, 5, rnd), true, rnd);
    expect(winnersOf(game)).toEqual([3, 5]);
  });

  it('motivo da vitória em texto', () => {
    const name = (id: number) => (id === 3 ? 'Carla' : '?');
    expect(winReasonText({ winner: 'impostors', reason: 'wordGuessed', guesserId: 3 }, name)).toBe(
      'Carla (impostor) acertou a palavra',
    );
    expect(winReasonText({ winner: 'impostors', reason: 'impostorEscaped' }, name)).toBe(
      'O impostor escapou da votação',
    );
  });
});

describe('quem começa e avisos (IMP-04.1, IMP-05.4)', () => {
  it('sorteia quem começa ao fim da distribuição, só entre quem está no jogo', () => {
    const game = inRound(multi, [3, 5]);
    expect(game.participants).toContain(game.starterId);
    const later = { ...game, eliminated: [2, 3, 4] };
    for (let seed = 1; seed <= 30; seed++) {
      expect([5, 6, 7]).toContain(drawStarter(later, seededRandom(seed)));
    }
  });

  it('nova rodada sorteia de novo e nunca um eliminado', () => {
    const game = applyVote(inRound(multi, [3, 5]), 2, rnd);
    expect(game.round).toBe(2);
    expect(game.starterId).not.toBe(2);
    expect(game.participants).toContain(game.starterId);
  });

  it('a votação deixa um aviso com quem saiu e se era impostor', () => {
    const innocent = applyVote(inRound(multi, [3, 5]), 2, rnd);
    expect(innocent.notice).toEqual({ via: 'vote', playerId: 2, wasImpostor: false });
    expect(dismissNotice(innocent).notice).toBeNull();
    const impostor = applyVote(inRound(multi, [3, 5]), 3, rnd);
    expect(impostor.notice).toEqual({ via: 'vote', playerId: 3, wasImpostor: true });
    const nobody = applyVote(inRound(master, [3]), null, rnd);
    expect(nobody.notice).toEqual({ via: 'vote', playerId: null, wasImpostor: false });
    expect(nobody.phase).toBe('finished');
  });

  it('responder o palpite limpa o aviso', () => {
    const game = answerGuess(applyVote(inRound(multi, [3, 5]), 3, rnd), false, rnd);
    expect(game.notice).toBeNull();
    expect(game.phase).toBe('round');
  });

  it('palpite errado durante a rodada avisa que o impostor saiu', () => {
    const wrong = guessDuringRound(inRound(multi, [3, 5]), 5, false, rnd);
    expect(wrong.ok && wrong.game.notice).toEqual({ via: 'guess', playerId: 5, wasImpostor: true });
  });
});
