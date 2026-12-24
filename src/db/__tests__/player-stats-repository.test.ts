/**
 * @jest-environment node
 */
import { DEFAULT_IMPOSTOR_CONFIG } from '../../domain/impostor';
import type { MatchConfig } from '../../domain/match';
import type { StatsCount } from '../../domain/player-stats';
import { seededRandom } from '../../domain/random';
import { DEFAULT_SCORING } from '../../domain/scoring';
import { DEFAULT_TURN_RULES } from '../../domain/turns';
import { registerExternalResult } from '../external-results-repository';
import { adjustFodinhaValue, endFodinha, startFodinha } from '../fodinha-repository';
import {
  answerImpostorGuess,
  cancelImpostorGame,
  confirmImpostorReveal,
  impostorGameByIdQuery,
  saveImpostorConfig,
  startImpostorGame,
  voteImpostor,
} from '../impostor-repository';
import { applyMatchAction, startMatch } from '../matches-repository';
import { loadProfileStats } from '../player-stats-repository';
import { listProfiles, mergeProfiles } from '../profiles-repository';
import {
  archiveSession,
  createSession,
  deleteArchivedSession,
  removePlayer,
  sessionPlayersQuery,
} from '../sessions-repository';
import { saveDraw } from '../teams-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

const config: MatchConfig = {
  turnUnit: 'player',
  rules: DEFAULT_TURN_RULES,
  scoring: { ...DEFAULT_SCORING, win: { winner: 'highest', end: { type: 'manual' } } },
};

let db: AppDatabase;

beforeEach(() => {
  db = createTestDatabase();
});

const idsOf = (sessionId: number) =>
  sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);

/** Partida de placar em que vence o jogador `winner` (ou é interrompida). */
function play(sessionId: number, winner: number, gameName: string, stopped = false) {
  const id = startMatch(
    db,
    sessionId,
    { config, players: idsOf(sessionId), teams: [] },
    { gameName },
  );
  applyMatchAction(db, id, { type: 'addPoints', key: `p:${winner}`, delta: 1 });
  applyMatchAction(db, id, { type: 'finish', stopped });
}

/** "partidas/vitórias/empates" de um perfil. */
const count = (name: string) => {
  const profile = listProfiles(db).find((p) => p.name === name)!;
  const stats: StatsCount | undefined = loadProfileStats(db).get(profile.id);
  return stats ? `${stats.played}/${stats.wins}/${stats.draws}` : 'nada';
};

it('soma as sessões, inclusive arquivadas, e ignora interrompidas e em andamento (RF-18.6)', () => {
  const one = createSession(db, 'Uma', ['Ana', 'Bia']);
  play(one, idsOf(one)[0], 'Truco');
  play(one, idsOf(one)[0], 'Truco', true);
  archiveSession(db, one);
  const two = createSession(db, 'Duas', ['ana', 'Caio']);
  play(two, idsOf(two)[1], 'Uno');
  startMatch(db, two, { config, players: idsOf(two), teams: [] });

  expect([count('Ana'), count('Bia'), count('Caio')]).toEqual(['2/1/0', '1/0/0', '1/1/0']);

  deleteArchivedSession(db, one);
  expect([count('Ana'), count('Bia')]).toEqual(['1/0/0', 'nada']);
});

it('quem saiu da sessão mantém as partidas que jogou', () => {
  const id = createSession(db, 'Uma', ['Ana', 'Bia']);
  play(id, idsOf(id)[0], 'Truco');
  removePlayer(db, id, idsOf(id)[0]);
  expect(count('Ana')).toBe('1/1/0');
});

it('conta jogo fora do app, Fodinha e Impostor, sem o mestre e sem a cancelada', () => {
  const id = createSession(db, 'Uma', ['Ana', 'Bia', 'Caio', 'Davi']);
  const [ana, bia, caio, davi] = idsOf(id);
  saveDraw(db, id, 'random', [
    [ana, bia],
    [caio, davi],
  ]);
  registerExternalResult(db, id, { gameName: 'Vôlei', winnerTeam: 0 });
  expect([count('Ana'), count('Davi')]).toEqual(['1/1/0', '1/0/0']);

  startFodinha(db, id, 3);
  adjustFodinhaValue(db, id, caio, 'lives', -1);
  endFodinha(db, id);
  expect([count('Ana'), count('Caio')]).toEqual(['2/1/1', '2/0/0']);

  saveImpostorConfig(db, id, { ...DEFAULT_IMPOSTOR_CONFIG, wordSource: 'master', masterId: ana });
  const word = { text: 'Praia', hint: 'Lugar', authorId: null };
  const game = startImpostorGame(db, id, word, seededRandom(3));
  for (let i = 0; i < 3; i++) confirmImpostorReveal(db, game);
  const impostor = impostorGameByIdQuery(db, game).get()!.state.impostors[0];
  voteImpostor(db, game, impostor);
  answerImpostorGuess(db, game, false);
  cancelImpostorGame(db, startImpostorGame(db, id, word, seededRandom(4)));

  expect(count('Ana')).toBe('2/1/1');
  const stats = [...loadProfileStats(db).values()].flatMap((s) =>
    s.games.filter((g) => g.game === 'Impostor'),
  );
  expect(stats.map((g) => g.wins).sort()).toEqual([0, 1, 1]);
});

it('juntar dois perfis soma as partidas e as vitórias (RF-18.7)', () => {
  const one = createSession(db, 'Uma', ['Beatriz', 'Ana']);
  const two = createSession(db, 'Duas', ['Bia', 'Ana']);
  play(one, idsOf(one)[0], 'Truco');
  play(two, idsOf(two)[0], 'Truco');
  play(two, idsOf(two)[1], 'Truco');
  const id = (name: string) => listProfiles(db).find((p) => p.name === name)!.id;
  mergeProfiles(db, id('Beatriz'), id('Bia'));
  expect(count('Beatriz')).toBe('3/2/0');
  expect(count('Ana')).toBe('3/1/0');
});
