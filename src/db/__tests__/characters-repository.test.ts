/**
 * @jest-environment node
 */
import { parseCharacterText } from '../../domain/characters';
import {
  characterListsQuery,
  createCharacterList,
  DEFAULT_CHARACTER_SETTINGS,
  deleteCharacterList,
  getCharacterDrawSettings,
  lastCharacterDrawQuery,
  saveCharacterDraw,
  saveCharacterDrawSettings,
  updateCharacterList,
} from '../characters-repository';
import { archiveSession, createSession, deleteArchivedSession } from '../sessions-repository';
import { getDrawSettings } from '../teams-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia']);
});

describe('listas de personagens (RF-16.1)', () => {
  it('cria, edita e exclui listas globais', () => {
    const { entries } = parseCharacterText('Ana; 7; jett, sage');
    const id = createCharacterList(db, { name: ' Valorant ', entries });
    expect(characterListsQuery(db).all()).toEqual([{ id, name: 'Valorant', entries }]);

    const changed = parseCharacterText('Ana; jett\nBia; omen').entries;
    updateCharacterList(db, id, { name: 'Valorant', entries: changed });
    expect(characterListsQuery(db).all()[0].entries).toEqual(changed);

    deleteCharacterList(db, id);
    expect(characterListsQuery(db).all()).toEqual([]);
  });
});

describe('sorteio de personagens na sessão (RF-16.5, RF-16.6)', () => {
  it('guarda a configuração e o último sorteio', () => {
    expect(getCharacterDrawSettings(db, sessionId)).toEqual(DEFAULT_CHARACTER_SETTINGS);
    saveCharacterDrawSettings(db, sessionId, { listId: 3, repeatRule: 'all', excluded: [9] });
    expect(getCharacterDrawSettings(db, sessionId)).toEqual({
      listId: 3,
      repeatRule: 'all',
      excluded: [9],
    });

    const first = [{ playerId: 1, name: 'Ana', character: 'jett', teamIndex: 0, repeated: false }];
    saveCharacterDraw(db, sessionId, 'Valorant', first);
    const second = [{ ...first[0], character: 'sage' }];
    saveCharacterDraw(db, sessionId, 'Valorant', second);
    const rows = lastCharacterDrawQuery(db, sessionId).all();
    expect(rows).toHaveLength(1);
    expect(rows[0].results).toEqual(second);

    archiveSession(db, sessionId);
    deleteArchivedSession(db, sessionId);
    expect(lastCharacterDrawQuery(db, sessionId).all()).toEqual([]);
  });

  it('o ranqueado começa pelos resultados da sessão (RF-02.3.5)', () => {
    expect(getDrawSettings(db, sessionId)).toMatchObject({
      rankedSource: 'results',
      rankedListId: null,
    });
  });
});
