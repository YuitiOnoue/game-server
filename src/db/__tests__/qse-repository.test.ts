/**
 * @jest-environment node
 */
import { sql } from 'drizzle-orm';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseBulkText, wordKey } from '../../domain/dictionary';
import { currentQsePlayer, QSE_DEFAULT_CATEGORY, qsePlacement } from '../../domain/quem-sou-eu';
import { seededRandom } from '../../domain/random';
import { loadHistory } from '../history-repository';
import { loadProfileStats } from '../player-stats-repository';
import {
  endQse,
  guessedQse,
  nextQseReveal,
  passQse,
  passQseOnline,
  qseCategoryWords,
  qseGameQuery,
  saveQseTime,
  sessionQseResultsQuery,
  startQse,
  startQsePlay,
  undoQse,
  writeQseCharacter,
  writeQseCharacterOnline,
} from '../qse-repository';
import {
  addDictionaryWords,
  dictionaryWordCount,
  drawDictionaryWord,
} from '../dictionary-repository';
import { sessionRankingEntries } from '../ranking-repository';
import { createSession, sessionPlayersQuery } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia', 'Caio']);
});

const players = () => sessionPlayersQuery(db, sessionId).all();
const state = () => qseGameQuery(db, sessionId).get()!.state;

describe('Quem sou eu? no banco (QSE)', () => {
  it('a lista inicial traz a categoria Personagens (QSE-01.3)', () => {
    expect(qseCategoryWords(db, QSE_DEFAULT_CATEGORY).length).toBeGreaterThanOrEqual(30);
  });

  it('não repete personagens do dicionário na sessão enquanto houver novos (QSE-01.3)', () => {
    addDictionaryWords(db, parseBulkText('A\nB\nC\nD\nE\nF', 'Teste'));
    const options = {
      players: players(),
      source: 'dicionario' as const,
      category: 'Teste',
      turnSeconds: null,
    };
    expect(startQse(db, sessionId, options, seededRandom(1))).toBe('ok');
    const primeiro = Object.values(state().characters);
    endQse(db, sessionId);
    expect(startQse(db, sessionId, options, seededRandom(1))).toBe('ok');
    const segundo = Object.values(state().characters);
    expect(new Set([...primeiro, ...segundo]).size).toBe(6);
  });

  it.each([5, 6])(
    'renova os ciclos com %i personagens e compartilha o consumo com Palavras',
    (size) => {
      const filter = { category: 'Teste' };
      const words = Array.from({ length: size }, (_, i) => `Personagem ${i}`);
      addDictionaryWords(db, parseBulkText(words.join('\n'), filter.category));
      addDictionaryWords(db, parseBulkText('Outra palavra', 'Outra categoria'));
      const other = createSession(db, 'Outra', ['Lia']);
      drawDictionaryWord(db, other, filter, () => 0);
      drawDictionaryWord(db, sessionId, { category: 'Outra categoria' }, () => 0);
      const options = {
        players: players(),
        source: 'dicionario' as const,
        category: filter.category,
        turnSeconds: null,
      };
      const play = () => {
        expect(startQse(db, sessionId, options, seededRandom(1))).toBe('ok');
        const shown = new Set(Object.values(state().characters));
        expect(shown.size).toBe(3);
        endQse(db, sessionId);
        return shown;
      };
      const first = play();
      const second = play();
      expect(words.filter((word) => !first.has(word)).every((word) => second.has(word))).toBe(true);
      expect(dictionaryWordCount(db, sessionId, filter).remaining).toBe(size === 5 ? 4 : 0);
      const third = play();
      if (size === 5) {
        const carried = words.find((word) => first.has(word) && second.has(word));
        expect(third.has(carried!)).toBe(false);
        const fromTool = drawDictionaryWord(db, sessionId, filter, () => 0);
        expect(fromTool?.restarted).toBe(false);
        expect(third.has(fromTool!.word.text)).toBe(false);
        expect(dictionaryWordCount(db, sessionId, filter).remaining).toBe(0);
        play();
        expect(dictionaryWordCount(db, sessionId, filter).remaining).toBe(2);
      } else {
        const fourth = play();
        expect(new Set([...third, ...fourth]).size).toBe(6);
      }
      expect(dictionaryWordCount(db, other, filter).remaining).toBe(size - 1);
      expect(dictionaryWordCount(db, sessionId, { category: 'Outra categoria' }).remaining).toBe(0);
    },
  );

  it('sorteia personagens do dicionário e joga até o fim (QSE-01 a QSE-05)', () => {
    const start = startQse(
      db,
      sessionId,
      { players: players(), source: 'dicionario', category: QSE_DEFAULT_CATEGORY, turnSeconds: 60 },
      seededRandom(3),
    );
    expect(start).toBe('ok');
    const s = state();
    expect(s.phase).toBe('distribuir');
    expect(new Set(Object.values(s.characters)).size).toBe(3);

    for (let i = 0; i < 3; i++) nextQseReveal(db, sessionId);
    expect(currentQsePlayer(state())?.name).toBe('Ana');
    passQse(db, sessionId, 1000);
    expect(currentQsePlayer(state())?.name).toBe('Bia');
    guessedQse(db, sessionId, 2000);
    guessedQse(db, sessionId, 3000);
    expect(state().phase).toBe('fim');
    expect(qsePlacement(state()).map((r) => [r.player.name, r.lost])).toEqual([
      ['Bia', false],
      ['Caio', false],
      ['Ana', true],
    ]);
  });

  it('desfaz a última jogada, um nível só (QSE-06.2)', () => {
    startQse(db, sessionId, {
      players: players(),
      source: 'jogadores',
      category: QSE_DEFAULT_CATEGORY,
      turnSeconds: null,
    });
    writeQseCharacter(db, sessionId, players()[0].id, 'Shrek');
    writeQseCharacter(db, sessionId, players()[1].id, 'Saci');
    undoQse(db, sessionId);
    expect(state().step).toBe(1);
    expect(state().characters).toEqual({ [players()[1].id]: 'Shrek' });
    undoQse(db, sessionId);
    expect(state().step).toBe(1);
  });

  it('guarda o tempo ao sair e o desfazer volta a rodada e o tempo (QSE-04.7, QSE-06.2)', () => {
    startQse(db, sessionId, {
      players: players(),
      source: 'dicionario',
      category: QSE_DEFAULT_CATEGORY,
      turnSeconds: null,
    });
    startQsePlay(db, sessionId);
    const [ana, bia] = players();
    passQse(db, sessionId, 1000);
    const vezDaBia = state().moves;
    saveQseTime(db, sessionId, vezDaBia, 2000);
    expect(state().times).toEqual({ [ana.id]: 1000, [bia.id]: 2000 });
    // O tempo de uma vez que já passou não conta para quem está jogando agora.
    saveQseTime(db, sessionId, vezDaBia - 1, 9000);
    expect(state().times).toEqual({ [ana.id]: 1000, [bia.id]: 2000 });

    guessedQse(db, sessionId, 500);
    passQse(db, sessionId, 4000);
    expect(state().round).toBe(2);
    undoQse(db, sessionId);
    // Caio volta à vez com o tempo que já tinha usado.
    expect(currentQsePlayer(state())?.name).toBe('Caio');
    expect(state()).toMatchObject({ round: 1, guessedRounds: { [bia.id]: 1 } });
    expect(state().times).toEqual({ [ana.id]: 1000, [bia.id]: 2500, [players()[2].id]: 4000 });
  });

  it('guarda a colocação quando o jogo acaba, uma vez só, e o desfazer a tira (QSE-05.4)', () => {
    const results = () => sessionQseResultsQuery(db, sessionId).all();
    const winners = () => results().map((r) => r.placement[0].name);
    const start = () => {
      startQse(db, sessionId, {
        players: players(),
        source: 'dicionario',
        category: QSE_DEFAULT_CATEGORY,
        turnSeconds: null,
      });
      startQsePlay(db, sessionId);
    };
    start();
    guessedQse(db, sessionId, 0);
    expect(results()).toEqual([]);
    guessedQse(db, sessionId, 0);
    expect(winners()).toEqual(['Ana']);
    // Já acabou: nada mais muda.
    guessedQse(db, sessionId, 0);
    expect(winners()).toEqual(['Ana']);

    undoQse(db, sessionId);
    expect(results()).toEqual([]);
    guessedQse(db, sessionId, 0);
    endQse(db, sessionId);

    // Jogar de novo soma outra linha, e desfazer tira só a do jogo atual.
    start();
    passQse(db, sessionId, 0);
    guessedQse(db, sessionId, 0);
    guessedQse(db, sessionId, 0);
    expect(winners()).toEqual(['Ana', 'Bia']);
    undoQse(db, sessionId);
    expect(winners()).toEqual(['Ana']);
    // Encerrar no meio não guarda nada (QSE-06.3).
    endQse(db, sessionId);

    expect(loadHistory(db, sessionId)).toMatchObject([
      { game: 'Quem sou eu?', result: 'Ana venceu', participants: ['Ana', 'Bia', 'Caio'] },
    ]);
    expect(sessionRankingEntries(db, sessionId)).toMatchObject([{ kind: 'qse' }]);
    expect([...loadProfileStats(db).values()].map((s) => [s.played, s.wins])).toEqual([
      [1, 1],
      [1, 0],
      [1, 0],
    ]);
  });

  it('aceita um personagem por aparelho, em qualquer ordem, e começa direto (QSE-07)', () => {
    startQse(db, sessionId, {
      players: players(),
      source: 'jogadores',
      category: QSE_DEFAULT_CATEGORY,
      turnSeconds: null,
    });
    const [ana, bia, caio] = players();
    writeQseCharacterOnline(db, sessionId, bia.id, 0, 'Errado');
    expect(state().step).toBe(0);
    writeQseCharacterOnline(db, sessionId, caio.id, 2, 'Batman');
    writeQseCharacterOnline(db, sessionId, caio.id, 2, 'Repetido');
    writeQseCharacterOnline(db, sessionId, bia.id, 1, 'Saci');
    writeQseCharacterOnline(db, sessionId, ana.id, 0, 'Shrek');
    expect(state().characters).toEqual({
      [ana.id]: 'Batman',
      [bia.id]: 'Shrek',
      [caio.id]: 'Saci',
    });
    startQsePlay(db, sessionId);
    expect(currentQsePlayer(state())?.name).toBe('Ana');
    undoQse(db, sessionId);
    expect(state().phase).toBe('distribuir');

    // QSE-07.11: só quem está na vez a passa no próprio aparelho, e o toque repetido não conta.
    startQsePlay(db, sessionId);
    const { moves } = state();
    passQseOnline(db, sessionId, bia.id, moves, 0);
    expect(currentQsePlayer(state())?.name).toBe('Ana');
    passQseOnline(db, sessionId, ana.id, moves, 2_000);
    passQseOnline(db, sessionId, ana.id, moves, 2_000);
    expect(currentQsePlayer(state())?.name).toBe('Bia');
    expect(state().times).toEqual({ [ana.id]: 2_000 });
    undoQse(db, sessionId);
    expect(currentQsePlayer(state())?.name).toBe('Ana');
  });

  it('não começa se a categoria tem menos personagens que jogadores', () => {
    expect(
      startQse(db, sessionId, {
        players: players(),
        source: 'dicionario',
        category: 'Não existe',
        turnSeconds: null,
      }),
    ).toBe('poucosPersonagens');
    expect(qseGameQuery(db, sessionId).get()).toBeUndefined();
  });

  it('encerrar tira o jogo da sessão (QSE-06.3)', () => {
    startQse(db, sessionId, {
      players: players(),
      source: 'jogadores',
      category: QSE_DEFAULT_CATEGORY,
      turnSeconds: null,
    });
    endQse(db, sessionId);
    expect(qseGameQuery(db, sessionId).get()).toBeUndefined();
  });
});

it('não consome palavras extras ao repetir início de jogo ativo', () => {
  addDictionaryWords(db, parseBulkText('A\nB\nC\nD\nE\nF', 'Teste'));
  const options = {
    players: players(),
    source: 'dicionario' as const,
    category: 'Teste',
    turnSeconds: null,
  };
  startQse(db, sessionId, options, seededRandom(1));
  const first = Object.values(state().characters);
  startQse(db, sessionId, options, seededRandom(1));
  expect(Object.values(state().characters)).toEqual(first);
  const used = db.get<{ total: number }>(sql`select count(*) as total from dictionary_draws`);
  expect(used).toEqual({ total: 3 });
});

it('preserva a palavra e a grafia da categoria quando a migração encontra um personagem existente', () => {
  db.run(sql`delete from dictionary_words where category = ${QSE_DEFAULT_CATEGORY}`);
  addDictionaryWords(db, parseBulkText('PAPÁI NOEL ; Minha dica', 'personagens'));
  const migration = readFileSync(resolve(__dirname, '../../../drizzle/0027_qse_games.sql'), 'utf8');
  const [, seed] = migration.split('--> statement-breakpoint');
  db.run(sql.raw(seed));

  const entries = db.all<{ text: string; category: string; hint: string }>(
    sql`select text, category, hint from dictionary_words where lower(category) = 'personagens'`,
  );
  expect(entries).toHaveLength(32);
  expect(entries.every((entry) => entry.category === 'personagens')).toBe(true);
  expect(entries.filter((entry) => wordKey(entry.text) === 'papai noel')).toEqual([
    { text: 'PAPÁI NOEL', category: 'personagens', hint: 'Minha dica' },
  ]);
});
