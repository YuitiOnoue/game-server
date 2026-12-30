/**
 * @jest-environment node
 */
import { DEFAULT_IMPOSTOR_CONFIG, nextToReveal } from '../../domain/impostor';
import { EXAMPLE_PRESETS } from '../../domain/preset';
import { seededRandom } from '../../domain/random';
import {
  activeImpostorGameQuery,
  answerImpostorGuess,
  cancelImpostorGame,
  confirmImpostorReveal,
  dismissImpostorNotice,
  endImpostorByGroup,
  guessImpostorDuringRound,
  impostorGameByIdQuery,
  ImpostorError,
  loadImpostorConfig,
  loadStartConfig,
  saveImpostorConfig,
  saveNextImpostorConfig,
  startImpostorGame,
  voteImpostor,
  addImpostorWord,
  castImpostorBallot,
  finishedImpostorGamesQuery,
  remainingWordCount,
  saveImpostorTimer,
  startImpostorClosedVote,
  startImpostorGameFromBank,
  startImpostorGameFromDictionary,
  undoImpostor,
} from '../impostor-repository';
import { addDictionaryWords, deleteDictionaryCategory } from '../dictionary-repository';
import { parseBulkText } from '../../domain/dictionary';
import { impostorWords } from '../schema';
import { createSession, removePlayer, sessionPlayersQuery } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;
let ids: number[];
const word = { text: 'Praia', hint: 'Verão', authorId: null };

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bruno', 'Carla', 'Davi']);
  ids = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
});

it('sem configuração salva, usa o padrão', () => {
  expect(loadImpostorConfig(db, sessionId)).toEqual(DEFAULT_IMPOSTOR_CONFIG);
});

it('salva a última configuração na sessão (IMP-01.9)', () => {
  const config = {
    ...DEFAULT_IMPOSTOR_CONFIG,
    wordSource: 'master' as const,
    masterId: ids[0],
    impostorGetsHint: false,
  };
  saveImpostorConfig(db, sessionId, config);
  expect(loadImpostorConfig(db, sessionId)).toEqual(config);
  saveImpostorConfig(db, sessionId, { ...config, voting: 'closed' });
  expect(loadImpostorConfig(db, sessionId).voting).toBe('closed');
});

it('preset do Impostor vale só para a próxima partida e não troca a última (RF-10.9)', () => {
  const last = {
    ...DEFAULT_IMPOSTOR_CONFIG,
    wordSource: 'master' as const,
    masterId: ids[0],
    voting: 'closed' as const,
  };
  saveImpostorConfig(db, sessionId, last);
  const preset = {
    ...DEFAULT_IMPOSTOR_CONFIG,
    wordSource: 'master' as const,
    masterId: ids[1],
    timer: { enabled: false, seconds: 60 },
  };
  saveNextImpostorConfig(db, sessionId, preset);
  expect(loadImpostorConfig(db, sessionId)).toEqual(last);
  expect(loadStartConfig(db, sessionId)).toEqual(preset);
  const id = startImpostorGame(db, sessionId, word, seededRandom(3));
  expect(impostorGameByIdQuery(db, id).get()!.state.config).toEqual(preset);
  // Depois de começar, volta a valer a última usada.
  expect(loadStartConfig(db, sessionId)).toEqual(last);
});

it('preset do Impostor numa sessão sem configuração salva (RF-10.9)', () => {
  saveNextImpostorConfig(db, sessionId, {
    ...DEFAULT_IMPOSTOR_CONFIG,
    wordSource: 'master' as const,
    masterId: ids[0],
  });
  expect(loadImpostorConfig(db, sessionId)).toEqual(DEFAULT_IMPOSTOR_CONFIG);
  expect(loadStartConfig(db, sessionId).masterId).toBe(ids[0]);
  // Começar pelo Impostor (sem preset) descarta a configuração do preset.
  saveImpostorConfig(db, sessionId, DEFAULT_IMPOSTOR_CONFIG);
  expect(loadStartConfig(db, sessionId).masterId).toBeNull();
});

it('o mestre que sai da sessão deixa de ser mestre', () => {
  saveImpostorConfig(db, sessionId, {
    ...DEFAULT_IMPOSTOR_CONFIG,
    wordSource: 'master' as const,
    masterId: ids[0],
  });
  removePlayer(db, sessionId, ids[0]);
  expect(loadImpostorConfig(db, sessionId).masterId).toBeNull();
});

it('começa, salva cada confirmação e retoma do banco (IMP-08.1)', () => {
  saveImpostorConfig(db, sessionId, {
    ...DEFAULT_IMPOSTOR_CONFIG,
    wordSource: 'master' as const,
    masterId: ids[0],
  });
  const id = startImpostorGame(db, sessionId, word, seededRandom(3));
  let state = impostorGameByIdQuery(db, id).get()!.state;
  expect(state.participants).toEqual(ids.slice(1));
  expect(state.impostors).toHaveLength(1);
  expect(nextToReveal(state)).toBe(ids[1]);

  confirmImpostorReveal(db, id);
  state = activeImpostorGameQuery(db, sessionId).get()!.state;
  expect(nextToReveal(state)).toBe(ids[2]);

  confirmImpostorReveal(db, id);
  confirmImpostorReveal(db, id);
  expect(impostorGameByIdQuery(db, id).get()!.state.phase).toBe('round');
});

it('não começa com configuração inválida nem com outra partida em andamento', () => {
  saveImpostorConfig(db, sessionId, { ...DEFAULT_IMPOSTOR_CONFIG, wordSource: 'master' as const });
  expect(() => startImpostorGame(db, sessionId, word)).toThrow(new ImpostorError('missingMaster'));
  saveImpostorConfig(db, sessionId, {
    ...DEFAULT_IMPOSTOR_CONFIG,
    wordSource: 'master' as const,
    masterId: ids[0],
  });
  startImpostorGame(db, sessionId, word);
  expect(() => startImpostorGame(db, sessionId, word)).toThrow(new ImpostorError('alreadyPlaying'));
});

it('encerrar sem resultado libera uma nova partida', () => {
  saveImpostorConfig(db, sessionId, {
    ...DEFAULT_IMPOSTOR_CONFIG,
    wordSource: 'master' as const,
    masterId: ids[0],
  });
  const id = startImpostorGame(db, sessionId, word);
  cancelImpostorGame(db, id);
  expect(activeImpostorGameQuery(db, sessionId).get()).toBeUndefined();
  expect(impostorGameByIdQuery(db, id).get()!.status).toBe('cancelled');
  // Partida encerrada não muda mais.
  expect(confirmImpostorReveal(db, id).revealed).toBe(0);
  expect(startImpostorGame(db, sessionId, word)).toBeGreaterThan(id);
});

it('"Encerrar" na duração dinâmica dá vitória aos impostores e pode ser desfeito (IMP-01.10)', () => {
  saveImpostorConfig(db, sessionId, {
    ...DEFAULT_IMPOSTOR_CONFIG,
    wordSource: 'players',
    length: 'dynamic',
  });
  const id = startImpostorGame(db, sessionId, word, seededRandom(3));
  for (let i = 0; i < 4; i++) confirmImpostorReveal(db, id);
  const { impostors } = impostorGameByIdQuery(db, id).get()!.state;
  voteImpostor(
    db,
    id,
    ids.find((p) => !impostors.includes(p))!,
  );
  endImpostorByGroup(db, id);
  let row = impostorGameByIdQuery(db, id).get()!;
  expect(row.status).toBe('finished');
  expect(row.state.result).toEqual({ winner: 'impostors', reason: 'groupEnded' });
  undoImpostor(db, id);
  row = impostorGameByIdQuery(db, id).get()!;
  expect(row.status).toBe('playing');
  expect(row.state.notice).not.toBeNull();
});

describe('rodadas e votação (IMP-04, IMP-05, IMP-06)', () => {
  let id: number;
  let impostor: number;
  beforeEach(() => {
    saveImpostorConfig(db, sessionId, {
      ...DEFAULT_IMPOSTOR_CONFIG,
      wordSource: 'master' as const,
      length: 'single',
      masterId: ids[0],
    });
    id = startImpostorGame(db, sessionId, word, seededRandom(3));
    for (let i = 0; i < 3; i++) confirmImpostorReveal(db, id);
    impostor = impostorGameByIdQuery(db, id).get()!.state.impostors[0];
  });

  it('eliminar o impostor pede o palpite; errar dá vitória aos inocentes', () => {
    expect(impostorGameByIdQuery(db, id).get()!.state.starterId).not.toBeNull();
    voteImpostor(db, id, impostor);
    expect(impostorGameByIdQuery(db, id).get()!.state.phase).toBe('guess');
    answerImpostorGuess(db, id, false);
    const row = impostorGameByIdQuery(db, id).get()!;
    expect(row.status).toBe('finished');
    expect(row.finishedAt).not.toBeNull();
    expect(row.state.result?.winner).toBe('innocents');
    expect(activeImpostorGameQuery(db, sessionId).get()).toBeUndefined();
  });

  it('o aviso da eliminação some depois do fim da partida', () => {
    const innocent = ids.slice(1).find((p) => p !== impostor)!;
    voteImpostor(db, id, innocent);
    expect(impostorGameByIdQuery(db, id).get()!.state.notice?.playerId).toBe(innocent);
    dismissImpostorNotice(db, id);
    const row = impostorGameByIdQuery(db, id).get()!;
    expect(row.state.notice).toBeNull();
    expect(row.state.result?.reason).toBe('impostorEscaped');
  });

  it('palpite durante a rodada confere se é impostor', () => {
    const innocent = ids.slice(1).find((p) => p !== impostor)!;
    expect(guessImpostorDuringRound(db, id, innocent, true)).toBe('notImpostor');
    expect(impostorGameByIdQuery(db, id).get()!.state.phase).toBe('round');
    expect(guessImpostorDuringRound(db, id, impostor, true)).toBeNull();
    expect(impostorGameByIdQuery(db, id).get()!.state.result?.reason).toBe('wordGuessed');
  });
});

describe('banco de palavras (IMP-03)', () => {
  beforeEach(() => {
    saveImpostorConfig(db, sessionId, { ...DEFAULT_IMPOSTOR_CONFIG, wordSource: 'players' });
  });

  it('reaproveita as palavras já salvas sem misturar sessões ou sortear palavras usadas', () => {
    const otherSessionId = createSession(db, 'Outra noite', []);
    db.insert(impostorWords)
      .values([
        { sessionId, text: 'Mar', hint: 'Ondas', drawnAt: new Date() },
        { sessionId, text: 'Praia', hint: 'Verão', authorId: ids[0] },
        { sessionId: otherSessionId, text: 'Deserto', hint: 'Areia' },
      ])
      .run();

    expect(remainingWordCount(db, sessionId)).toBe(1);
    const id = startImpostorGameFromBank(db, sessionId, () => 0);
    expect(impostorGameByIdQuery(db, id).get()!.state.word).toEqual({
      text: 'Praia',
      hint: 'Verão',
      authorId: ids[0],
    });
    expect(remainingWordCount(db, sessionId)).toBe(0);
    expect(remainingWordCount(db, otherSessionId)).toBe(1);
  });

  it('sorteia uma palavra que não volta a sair; o autor nunca é impostor', () => {
    ids.forEach((authorId, i) =>
      addImpostorWord(db, sessionId, { text: `P${i}`, hint: 'd', authorId }),
    );
    expect(remainingWordCount(db, sessionId)).toBe(4);
    const seen = new Set<string>();
    for (let i = 0; i < 4; i++) {
      const id = startImpostorGameFromBank(db, sessionId, seededRandom(i + 1));
      const state = impostorGameByIdQuery(db, id).get()!.state;
      expect(state.impostors).not.toContain(state.word.authorId);
      expect(state.participants).toEqual(ids);
      seen.add(state.word.text);
      cancelImpostorGame(db, id);
    }
    expect(seen.size).toBe(4);
    expect(remainingWordCount(db, sessionId)).toBe(0);
    expect(() => startImpostorGameFromBank(db, sessionId)).toThrow(new ImpostorError('noWords'));
  });

  it('palavra de quem saiu da sessão continua no banco (IMP-03.8)', () => {
    addImpostorWord(db, sessionId, { text: 'Praia', hint: 'Verão', authorId: ids[0] });
    removePlayer(db, sessionId, ids[0]);
    expect(remainingWordCount(db, sessionId)).toBe(1);
    const id = startImpostorGameFromBank(db, sessionId);
    expect(impostorGameByIdQuery(db, id).get()!.state.word.authorId).toBeNull();
  });

  it('se a partida não pode começar, a palavra não é gasta', () => {
    addImpostorWord(db, sessionId, { text: 'Praia', hint: 'Verão', authorId: ids[0] });
    startImpostorGame(db, sessionId, word);
    expect(() => startImpostorGameFromBank(db, sessionId)).toThrow(
      new ImpostorError('alreadyPlaying'),
    );
    expect(remainingWordCount(db, sessionId)).toBe(1);
  });
});

describe('votação fechada, desfazer, pontos e timer', () => {
  let id: number;
  let impostor: number;
  let others: number[];
  beforeEach(() => {
    saveImpostorConfig(db, sessionId, {
      ...DEFAULT_IMPOSTOR_CONFIG,
      wordSource: 'master' as const,
      masterId: ids[0],
      voting: 'closed',
    });
    id = startImpostorGame(db, sessionId, word, seededRandom(5));
    for (let i = 0; i < 3; i++) confirmImpostorReveal(db, id);
    impostor = impostorGameByIdQuery(db, id).get()!.state.impostors[0];
    others = ids.slice(1).filter((p) => p !== impostor);
  });

  it('votos ficam salvos um a um e o mais votado sai (IMP-05.2, IMP-08.1)', () => {
    startImpostorClosedVote(db, id);
    // Participantes em ordem: cada um vota no impostor, e o impostor vota num inocente.
    for (const voter of ids.slice(1)) {
      castImpostorBallot(db, id, voter === impostor ? others[0] : impostor);
      if (voter !== ids[3]) {
        expect(impostorGameByIdQuery(db, id).get()!.state.ballots?.[voter]).toBeDefined();
      }
    }
    const state = impostorGameByIdQuery(db, id).get()!.state;
    expect(state.eliminated).toEqual([impostor]);
    expect(state.phase).toBe('guess');
  });

  it('desfazer reabre a partida encerrada e os pontos acompanham (IMP-06.4, IMP-07)', () => {
    startImpostorClosedVote(db, id);
    for (const voter of ids.slice(1))
      castImpostorBallot(db, id, voter === impostor ? others[0] : impostor);
    answerImpostorGuess(db, id, false);
    expect(finishedImpostorGamesQuery(db, sessionId).all()).toHaveLength(1);
    undoImpostor(db, id);
    const row = impostorGameByIdQuery(db, id).get()!;
    expect(row.status).toBe('playing');
    expect(row.state.phase).toBe('guess');
    expect(finishedImpostorGamesQuery(db, sessionId).all()).toHaveLength(0);
  });

  it('guarda o tempo do timer da rodada (IMP-08.1)', () => {
    saveImpostorTimer(db, id, 42_000);
    expect(impostorGameByIdQuery(db, id).get()!.state.timer).toEqual({ round: 1, leftMs: 42_000 });
  });
});

describe('Impostor com palavra do dicionário (IMP-01.11, RF-08.6)', () => {
  it('sorteia uma palavra com dica da categoria escolhida, sem autor', () => {
    deleteDictionaryCategory(db, 'Animais');
    addDictionaryWords(db, parseBulkText('Gato ; Bigode\nCão', 'Animais'));
    saveImpostorConfig(db, sessionId, {
      ...DEFAULT_IMPOSTOR_CONFIG,
      wordSource: 'dictionary',
      dictionaryCategory: 'Animais',
    });
    const { gameId, restarted } = startImpostorGameFromDictionary(db, sessionId, seededRandom(1));
    expect(restarted).toBe(false);
    const state = impostorGameByIdQuery(db, gameId).get()!.state;
    expect(state.word).toEqual({ text: 'Gato', hint: 'Bigode', authorId: null });
    // Sem mestre: todos jogam.
    expect(state.participants).toHaveLength(4);
  });

  it('falha sem palavras com dica e não marca palavra quando já há partida', () => {
    saveImpostorConfig(db, sessionId, {
      ...DEFAULT_IMPOSTOR_CONFIG,
      wordSource: 'dictionary',
      dictionaryCategory: 'Nada',
    });
    expect(() => startImpostorGameFromDictionary(db, sessionId)).toThrow(ImpostorError);
    saveImpostorConfig(db, sessionId, {
      ...DEFAULT_IMPOSTOR_CONFIG,
      wordSource: 'dictionary',
      dictionaryCategory: null,
    });
    startImpostorGameFromDictionary(db, sessionId);
    expect(() => startImpostorGameFromDictionary(db, sessionId)).toThrow(ImpostorError);
  });

  it('sem dica para o impostor, aceita palavra sem dica e guarda a lista (IMP-01.12)', () => {
    deleteDictionaryCategory(db, 'Animais');
    addDictionaryWords(db, parseBulkText('Cão\nGato ; Bigode', 'Animais'));
    saveImpostorConfig(db, sessionId, {
      ...DEFAULT_IMPOSTOR_CONFIG,
      wordSource: 'dictionary',
      dictionaryCategory: 'Animais',
      impostorGetsHint: false,
      wordList: true,
    });
    const { gameId } = startImpostorGameFromDictionary(db, sessionId, seededRandom(1));
    const state = impostorGameByIdQuery(db, gameId).get()!.state;
    expect(state.wordList).toEqual({ category: 'Animais', words: ['Cão', 'Gato'] });
    expect(state.wordList!.words).toContain(state.word.text);
  });

  it('preset Local secreto: um lugar da categoria Lugares com os 100 lugares (LOC-09)', () => {
    const preset = EXAMPLE_PRESETS.find((p) => p.name === 'Local secreto')!.config.impostor!;
    saveNextImpostorConfig(db, sessionId, { ...DEFAULT_IMPOSTOR_CONFIG, ...preset });
    const { gameId } = startImpostorGameFromDictionary(db, sessionId);
    const state = impostorGameByIdQuery(db, gameId).get()!.state;
    expect(state.wordList?.category).toBe('Lugares');
    expect(state.wordList?.words).toHaveLength(100);
    expect(state.wordList?.words).toContain(state.word.text);
    expect(state.impostors).toHaveLength(1);
  });
});
