/** @jest-environment node */
import { createBackup } from '../backup';
import { addDictionaryWords, drawDictionaryWord } from '../dictionary-repository';
import { saveDiceSelection, saveRoll } from '../dice-repository';
import { applyMatchAction, changeMatchSettings, startMatch } from '../matches-repository';
import { ClosedSessionError } from '../open-session';
import {
  addPlayer,
  archiveSession,
  createSession,
  renamePlayer,
  sessionPlayersQuery,
} from '../sessions-repository';
import { saveTimer } from '../timer-repository';
import { createTestDatabase } from '../testing/test-database';
import { DEFAULT_MATCH_CONFIG } from '../../domain/preset';

it('preserva jogadores e partida após arquivar sem bloquear uma sessão aberta (RF-01.5)', () => {
  const db = createTestDatabase();
  const archived = createSession(db, 'Mesa antiga', ['Ana', 'Bia']);
  const open = createSession(db, 'Mesa aberta', ['Caio', 'Duda']);
  const players = sessionPlayersQuery(db, archived)
    .all()
    .map((row) => row.id);
  const setup = { config: DEFAULT_MATCH_CONFIG, players, teams: [] };
  const match = startMatch(db, archived, setup);

  archiveSession(db, archived);
  const before = createBackup(db, null).tabelas;
  const writes = [
    () => addPlayer(db, archived, 'Eva'),
    () => renamePlayer(db, archived, players[0], 'Ana M'),
    () => startMatch(db, archived, setup, { gameName: 'Outro' }),
    () => applyMatchAction(db, match, { type: 'addPoints', key: `p:${players[0]}`, delta: 1 }),
    () => changeMatchSettings(db, match, { adjustOnClose: true }),
  ];
  for (const write of writes) {
    expect(write).toThrow(ClosedSessionError);
    expect(createBackup(db, null).tabelas).toEqual(before);
  }
  addPlayer(db, open, 'Eva');
  expect(
    sessionPlayersQuery(db, open)
      .all()
      .map((row) => row.name),
  ).toEqual(['Caio', 'Duda', 'Eva']);
});

it('ignora gravações automáticas tardias e protege o histórico dos utilitários (RF-01.5)', () => {
  const db = createTestDatabase();
  const archived = createSession(db, 'Mesa antiga', ['Ana']);
  addDictionaryWords(db, [{ text: 'Teste', category: 'Categoria', hint: null, forbidden: [] }]);
  saveTimer(db, archived, { turnLeftMs: 5000 });
  saveDiceSelection(db, archived, { d6: 1 });
  archiveSession(db, archived);
  const before = createBackup(db, null).tabelas;
  saveTimer(db, archived, { turnLeftMs: 2000 });
  saveDiceSelection(db, archived, { d6: 2 });
  expect(() => drawDictionaryWord(db, archived, { category: 'Categoria' })).toThrow(
    ClosedSessionError,
  );
  expect(() => saveRoll(db, archived, { groups: [], total: null })).toThrow(ClosedSessionError);
  expect(createBackup(db, null).tabelas).toEqual(before);
});
