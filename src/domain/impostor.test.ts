import {
  answerGuess,
  asksForAnotherRound,
  endByGroup,
  buildWordList,
  minPlayersForPreset,
  impostorCountOf,
  isCorrectGuess,
  maxImpostorsFor,
  normalizePresetImpostorConfig,
  canUndo,
  cancelClosedVote,
  castBallot,
  impostorStandings,
  nextVoter,
  pointsOf,
  prepareBankWord,
  savedTimerMs,
  saveTimer,
  startClosedVote,
  tallyBallots,
  undo,
  undoLabel,
  voteOptions,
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
  pendingReveals,
  pendingVoters,
  seenOf,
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
const master: ImpostorConfig = {
  ...DEFAULT_IMPOSTOR_CONFIG,
  length: 'single',
  wordSource: 'master',
  masterId: 1,
};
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
    expect(validateConfig({ ...master, masterId: null }, PLAYERS)).toBe('missingMaster');
    expect(validateConfig({ ...master, masterId: 99 }, PLAYERS)).toBe('missingMaster');
    expect(validateConfig(master, [1, 2, 3])).toBe('tooFewParticipants');
    expect(validateConfig(master, [1, 2, 3, 4])).toBeNull();
    expect(canOfferImpostor(2)).toBe(false);
    expect(canOfferImpostor(3)).toBe(true);
  });

  it('o padrão sorteia do dicionário e já dá para começar (IMP-01.1)', () => {
    expect(DEFAULT_IMPOSTOR_CONFIG.wordSource).toBe('dictionary');
    expect(validateConfig(DEFAULT_IMPOSTOR_CONFIG, [1, 2, 3])).toBeNull();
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
    const saved = {
      ...multi,
      masterId: 99,
      impostorCount: 5,
      timer: { enabled: true, seconds: 5 },
    };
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
    for (let seed = 1; seed <= 50; seed++)
      drawn.add(drawImpostors([1, 2, 3, 4], 1, seededRandom(seed))[0]);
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
    expect(applyVote(round, 2, rnd).result).toEqual({
      winner: 'impostors',
      reason: 'impostorEscaped',
    });
    expect(applyVote(round, null, rnd).result).toEqual({
      winner: 'impostors',
      reason: 'impostorEscaped',
    });
  });

  it('palpite durante a rodada: errar elimina e os inocentes vencem (IMP-04.5)', () => {
    const round = inRound(master, [3]);
    const wrong = guessDuringRound(round, 3, false, rnd);
    expect(wrong.ok && wrong.game.result?.winner).toBe('innocents');
    const right = guessDuringRound(round, 3, true, rnd);
    expect(right.ok && right.game.result).toEqual({
      winner: 'impostors',
      reason: 'wordGuessed',
      guesserId: 3,
    });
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

describe('duração dinâmica (IMP-01.10)', () => {
  const dynamic: ImpostorConfig = { ...multi, length: 'dynamic' };

  it('usa os limites de impostores das várias rodadas (IMP-01.2)', () => {
    expect(maxImpostorsFor(dynamic, 6)).toBe(2);
    expect(impostorCountOf({ ...dynamic, impostorCount: 2 }, 5)).toBe(2);
    expect(normalizeConfig({ length: 'dynamic' }, PLAYERS).length).toBe('dynamic');
    expect(normalizePresetImpostorConfig({ length: 'dynamic', impostorCount: 5 })).toMatchObject({
      length: 'dynamic',
      impostorCount: 5,
    });
  });

  it('pergunta "Mais uma rodada?" depois de toda votação que não terminou o jogo', () => {
    const none = applyVote(inRound(dynamic, [3, 5]), null, rnd);
    expect(asksForAnotherRound(none)).toBe(true);
    const innocent = applyVote(inRound(dynamic, [3, 5]), 2, rnd);
    expect(asksForAnotherRound(innocent)).toBe(true);
    // Pegou um impostor e ainda há outro: pergunta depois do palpite errado.
    const caught = answerGuess(applyVote(inRound(dynamic, [3, 5]), 3, rnd), false, rnd);
    expect(caught.phase).toBe('round');
    expect(asksForAnotherRound(caught)).toBe(true);
    // Nas várias rodadas, não pergunta.
    expect(asksForAnotherRound(applyVote(inRound(multi, [3, 5]), null, rnd))).toBe(false);
  });

  it('"Mais uma rodada" segue como as várias rodadas', () => {
    const game = dismissNotice(applyVote(inRound(dynamic, [3, 5]), 2, rnd));
    expect(asksForAnotherRound(game)).toBe(false);
    expect(game.phase).toBe('round');
    expect(game.round).toBe(2);
    expect(game.eliminated).toEqual([2]);
  });

  it('"Encerrar": os impostores vencem, e desfazer volta para a pergunta (IMP-06.4)', () => {
    const asking = applyVote(inRound(dynamic, [3, 5]), 2, rnd);
    const ended = endByGroup(asking);
    expect(ended.phase).toBe('finished');
    expect(ended.round).toBe(1);
    expect(ended.result).toEqual({ winner: 'impostors', reason: 'groupEnded' });
    expect(winnersOf(ended)).toEqual([3, 5]);
    const back = undo(ended);
    expect(asksForAnotherRound(back)).toBe(true);
    expect(endByGroup(inRound(dynamic, [3, 5])).phase).toBe('round');
  });

  it('pegar todos os impostores ou acertar a palavra termina como hoje', () => {
    let game = answerGuess(applyVote(inRound(dynamic, [3]), 3, rnd), false, rnd);
    expect(game.result).toEqual({ winner: 'innocents', reason: 'allImpostorsEliminated' });
    // O resultado aparece direto, sem a tela do aviso.
    expect(game.notice).toBeNull();
    game = answerGuess(applyVote(inRound(dynamic, [3, 5]), 3, rnd), true, rnd);
    expect(game.result?.reason).toBe('wordGuessed');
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
    expect(winReasonText({ winner: 'impostors', reason: 'groupEnded' }, name)).toBe(
      'O grupo encerrou sem pegar o impostor',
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

describe('votação fechada (IMP-05.2, IMP-05.3)', () => {
  const closed: ImpostorConfig = { ...multi, voting: 'closed' };

  it('passa por quem está no jogo; ninguém vota em si', () => {
    let game = startClosedVote(applyVote(inRound(closed, [3, 5]), 2, rnd));
    game = { ...game, notice: null };
    expect(game.phase).toBe('voting');
    expect(nextVoter(game)).toBe(3);
    expect(voteOptions(game, 3)).toEqual([4, 5, 6, 7]);
    expect(castBallot(game, 3, rnd)).toBe(game);
    expect(castBallot(game, 2, rnd)).toBe(game);
    game = castBallot(game, 4, rnd);
    expect(nextVoter(game)).toBe(4);
  });

  it('o mais votado sai', () => {
    let game = startClosedVote(inRound(closed, [3, 5]));
    for (const [voter, target] of [
      [2, 3],
      [3, 2],
      [4, 3],
      [5, 2],
      [6, 3],
      [7, 3],
    ]) {
      expect(nextVoter(game)).toBe(voter);
      game = castBallot(game, target, rnd);
    }
    expect(game.eliminated).toEqual([3]);
    expect(game.phase).toBe('guess');
    expect(game.ballots).toBeNull();
  });

  it('empate: ninguém sai', () => {
    expect(tallyBallots({ 1: 2, 2: 1, 3: 4, 4: 3 })).toBeNull();
    expect(tallyBallots({ 1: 2, 2: 1, 3: 2 })).toBe(2);
    let game = startClosedVote(inRound(closed, [3, 5]));
    for (const [, target] of [
      [2, 3],
      [3, 2],
      [4, 3],
      [5, 2],
      [6, 4],
      [7, 6],
    ]) {
      game = castBallot(game, target, rnd);
    }
    expect(game.eliminated).toEqual([]);
    expect(game.notice).toEqual({ via: 'vote', playerId: null, wasImpostor: false });
    expect(game.round).toBe(2);
  });

  it('só volta para a rodada antes do primeiro voto', () => {
    const game = startClosedVote(inRound(closed, [3, 5]));
    expect(cancelClosedVote(game).phase).toBe('round');
    const voted = castBallot(game, 3, rnd);
    expect(cancelClosedVote(voted)).toBe(voted);
  });

  it('não começa no modo aberto', () => {
    const game = inRound(multi, [3, 5]);
    expect(startClosedVote(game)).toBe(game);
  });
});

describe('fora da ordem, no modo online (IMP-10.1, IMP-10.4)', () => {
  const closed: ImpostorConfig = { ...multi, voting: 'closed' };

  it('cada um confirma o papel quando quiser; o host pula quem vê no aparelho', () => {
    let game = start(master, [1, 2, 3, 4]);
    expect(pendingReveals(game)).toEqual([2, 3, 4]);
    expect(nextToReveal(game, [2, 3])).toBe(4);
    game = confirmReveal(game, rnd, 3);
    expect(seenOf(game)).toEqual([3]);
    expect(game.revealed).toBe(1);
    expect(nextToReveal(game)).toBe(2);
    expect(confirmReveal(game, rnd, 3)).toBe(game);
    expect(confirmReveal(game, rnd, 1)).toBe(game);
    game = confirmReveal(game, rnd, 4);
    expect(nextToReveal(game, [2])).toBeNull();
    game = confirmReveal(game, rnd, 2);
    expect(game.phase).toBe('round');
    expect(pendingReveals(game)).toEqual([]);
  });

  it('partida salva sem a lista de quem viu usa a contagem', () => {
    const game = { ...start(master, [1, 2, 3, 4]), revealed: 1 };
    expect(seenOf(game)).toEqual([2]);
    expect(nextToReveal(game)).toBe(3);
  });

  it('cada um vota no aparelho, em qualquer ordem, uma vez só', () => {
    let game = startClosedVote(inRound(closed, [3, 5]));
    expect(nextVoter(game, [2, 3])).toBe(4);
    game = castBallot(game, 2, rnd, 7);
    expect(pendingVoters(game)).toEqual([2, 3, 4, 5, 6]);
    expect(castBallot(game, 3, rnd, 7)).toBe(game);
    expect(castBallot(game, 6, rnd, 6)).toBe(game);
    for (const voter of [2, 3, 4, 5, 6]) game = castBallot(game, voter === 3 ? 2 : 3, rnd, voter);
    expect(game.eliminated).toEqual([3]);
  });
});

describe('desfazer (IMP-06.4)', () => {
  it('desfaz a eliminação e volta para a rodada', () => {
    const round = inRound(multi, [3, 5]);
    const after = applyVote(round, 2, rnd);
    expect(canUndo(after)).toBe(true);
    const back = undo(after);
    expect(back.eliminated).toEqual([]);
    expect(back.round).toBe(1);
    expect(canUndo(back)).toBe(false);
  });

  it('desfaz a resposta do palpite, inclusive depois do fim', () => {
    const guess = applyVote(inRound(master, [3]), 3, rnd);
    const finished = answerGuess(guess, true, rnd);
    expect(finished.phase).toBe('finished');
    const back = undo(finished);
    expect(back.phase).toBe('guess');
    expect(back.result).toBeNull();
    expect(answerGuess(back, false, rnd).result?.winner).toBe('innocents');
  });

  it('diz o que vai ser desfeito', () => {
    const round = inRound(multi, [3, 5]);
    expect(undoLabel(round)).toBe('Desfazer');
    expect(undoLabel(applyVote(round, null, rnd))).toBe('Desfazer votação');
    expect(undoLabel(applyVote(round, 2, rnd))).toBe('Desfazer eliminação');
    const guess = applyVote(round, 3, rnd);
    expect(undoLabel(answerGuess(guess, false, rnd))).toBe('Desfazer resposta do palpite');
    const risked = guessDuringRound(round, 3, true, rnd);
    expect(risked.ok && undoLabel(risked.game)).toBe('Desfazer resposta do palpite');
    const dynamic = { ...round, config: { ...round.config, length: 'dynamic' as const } };
    expect(undoLabel(endByGroup(applyVote(dynamic, null, rnd)))).toBe('Desfazer fim da partida');
  });

  it('só um nível', () => {
    const once = applyVote(inRound(multi, [3, 5]), 2, rnd);
    const twice = applyVote({ ...once, notice: null }, 4, rnd);
    expect(undo(twice).eliminated).toEqual([2]);
    expect(undo(undo(twice)).eliminated).toEqual([2]);
  });
});

describe('pontos na sessão (IMP-07)', () => {
  it('cada um do lado vencedor ganha os pontos do lado', () => {
    const game = answerGuess(applyVote(inRound(master, [3]), 3, rnd), false, rnd);
    expect([...pointsOf(game)]).toEqual([
      [2, 1],
      [4, 1],
      [5, 1],
      [6, 1],
      [7, 1],
    ]);
    const impostorWin = applyVote(inRound(master, [3]), 2, rnd);
    expect([...pointsOf(impostorWin)]).toEqual([[3, 2]]);
  });

  it('acumula entre partidas; o mestre não pontua', () => {
    const a = applyVote(inRound(master, [3]), 2, rnd);
    const b = answerGuess(applyVote(inRound(master, [3]), 3, rnd), false, rnd);
    const open = inRound(master, [4]);
    const names = { 1: 'Ana', 2: 'Bruno', 3: 'Carla', 4: 'Davi', 5: 'Edu', 6: 'Fabi', 7: 'Gil' };
    const standings = impostorStandings([a, b, open], names);
    expect(standings[0]).toEqual({ playerId: 3, name: 'Carla', points: 2, wins: 1 });
    expect(standings.find((s) => s.playerId === 1)).toBeUndefined();
    expect(standings.find((s) => s.playerId === 2)).toEqual({
      playerId: 2,
      name: 'Bruno',
      points: 1,
      wins: 1,
    });
  });
});

describe('banco de palavras e timer (IMP-03, IMP-08.1)', () => {
  it('a dica é obrigatória no banco', () => {
    expect(prepareBankWord('Praia', '', 2)).toEqual({ ok: false, error: 'emptyHint' });
    expect(prepareBankWord('Praia', 'Verão', 2)).toEqual({
      ok: true,
      word: { text: 'Praia', hint: 'Verão', authorId: 2 },
    });
  });

  it('o tempo salvo vale só para a rodada em que foi salvo', () => {
    const game = saveTimer(inRound(multi, [3, 5]), 45_000);
    expect(savedTimerMs(game)).toBe(45_000);
    expect(savedTimerMs(applyVote(game, 2, rnd))).toBeNull();
  });
});

describe('lista de palavras e rodada única com 2 (IMP-01.2, IMP-01.12, LOC-09)', () => {
  const seven = [1, 2, 3, 4, 5, 6, 7];
  const dictionary = {
    ...DEFAULT_IMPOSTOR_CONFIG,
    length: 'single' as const,
    wordSource: 'dictionary' as const,
    impostorGetsHint: false,
  };
  const word = { text: 'Cinema', hint: '', authorId: null };

  it('rodada única aceita 2 impostores só com 7 ou mais participantes', () => {
    expect(maxImpostorsFor({ length: 'single' }, 6)).toBe(1);
    expect(maxImpostorsFor({ length: 'single' }, 7)).toBe(2);
    expect(impostorCountOf({ ...dictionary, impostorCount: 2 }, 6)).toBe(1);
    const created = createGame({
      config: { ...dictionary, impostorCount: 2 },
      players: seven,
      word,
      random: seededRandom(3),
    });
    expect(created.ok && created.game.impostors).toHaveLength(2);
  });

  it('rodada única com 2: pegar um impostor que erra a palavra dá a vitória aos inocentes', () => {
    const created = createGame({
      config: { ...dictionary, impostorCount: 2 },
      players: seven,
      word,
      random: seededRandom(3),
    });
    if (!created.ok) throw new Error();
    let game = created.game;
    while (game.phase === 'distribution') game = confirmReveal(game, seededRandom(1));
    const voted = applyVote(game, game.impostors[0], seededRandom(1));
    expect(voted.phase).toBe('guess');
    expect(answerGuess(voted, false, seededRandom(1)).result?.winner).toBe('innocents');
  });

  it('guarda a lista só com a opção ligada e confere o palpite', () => {
    const list = buildWordList('Lugares', ['Padaria', 'cinema', 'Museu'], 'Cinema');
    expect(list.words).toEqual(['Cinema', 'Museu', 'Padaria']);
    const on = createGame({
      config: { ...dictionary, wordList: true },
      players: seven,
      word,
      random: seededRandom(3),
      wordList: list,
    });
    const off = createGame({
      config: dictionary,
      players: seven,
      word,
      random: seededRandom(3),
      wordList: list,
    });
    expect(on.ok && on.game.wordList).toEqual(list);
    expect(off.ok && off.game.wordList).toBeNull();
    if (!on.ok) throw new Error();
    expect(isCorrectGuess(on.game, 'cinema')).toBe(true);
    expect(isCorrectGuess(on.game, 'Museu')).toBe(false);
  });

  it('a lista só vale com a origem Dicionário', () => {
    expect(normalizeConfig({ wordSource: 'master', wordList: true }, seven).wordList).toBe(false);
  });
});

describe('preset do Impostor (RF-10.9)', () => {
  it('guarda a configuração sem o mestre e dentro dos limites', () => {
    const config = normalizePresetImpostorConfig({
      ...DEFAULT_IMPOSTOR_CONFIG,
      length: 'single',
      masterId: 3,
      impostorCount: 9,
      timer: { enabled: true, seconds: 5 },
      voting: 'secreta' as never,
    });
    expect(config).not.toHaveProperty('masterId');
    expect(config.impostorCount).toBe(2);
    expect(config.timer.seconds).toBe(30);
    expect(config.voting).toBe('open');
    expect(normalizePresetImpostorConfig({ length: 'multi', impostorCount: 9 }).impostorCount).toBe(
      5,
    );
    expect(normalizePresetImpostorConfig(null)).toEqual(
      (({ masterId, ...rest }) => rest)(DEFAULT_IMPOSTOR_CONFIG),
    );
  });

  it('com a lista de palavras pede 4 jogadores; sem ela, 3', () => {
    expect(minPlayersForPreset({ wordList: true })).toBe(4);
    expect(minPlayersForPreset({ wordList: false })).toBe(3);
  });

  it('ao começar, os impostores se ajustam aos jogadores', () => {
    const preset = normalizePresetImpostorConfig({ impostorCount: 2 });
    expect(impostorCountOf(normalizeConfig(preset, [1, 2, 3, 4, 5, 6, 7]), 7)).toBe(2);
    expect(impostorCountOf(normalizeConfig(preset, [1, 2, 3, 4]), 4)).toBe(1);
  });
});
