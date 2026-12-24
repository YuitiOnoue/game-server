/** @jest-environment node */
import { addDictionaryWords } from '../db/dictionary-repository';
import { groupWordCount, replaceGroupWords } from '../db/group-words-repository';
import { createSession } from '../db/sessions-repository';
import { createTestDatabase } from '../db/testing/test-database';

const mockGuardado = new Map<string, string>();
jest.mock('./registro-host', () => ({
  registroHost: {
    getItemSync: (chave: string) => mockGuardado.get(chave) ?? null,
    setItemSync: (chave: string, valor: string) => mockGuardado.set(chave, valor),
    removeItemSync: (chave: string) => mockGuardado.delete(chave),
  },
}));

/** Como o app que acabou de abrir: só o que está guardado no aparelho continua. */
function abrirApp() {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('./palavras-vez') as typeof import('./palavras-vez')).palavrasVez;
}

const sala = { codigo: 'ABCDE', jogador: 2, aqui: false };

beforeEach(() => mockGuardado.clear());

it('sorteia do grupo, ignora pedido repetido e avisa a última (RF-08.12)', () => {
  const db = createTestDatabase();
  const sessionId = createSession(db, 'Mesa', ['Ana', 'Bia']);
  replaceGroupWords(db, sessionId, ['Sol', 'Mar']);
  const vez = abrirApp();
  vez.comecar(db, { ...sala, sessionId, origem: { tipo: 'grupo', porJogador: 1 } });
  const primeira = vez.getSnapshot()!;
  expect(primeira).toMatchObject({ jogador: 2, acabou: false, recomecou: false });

  vez.proxima(db, primeira.numero);
  const segunda = vez.getSnapshot()!;
  expect(segunda.numero).toBeGreaterThan(primeira.numero);
  expect([primeira.palavra.texto, segunda.palavra.texto].sort()).toEqual(['Mar', 'Sol']);
  expect(segunda.acabou).toBe(true);

  // O mesmo pedido chega de novo depois de uma queda, e a última palavra não some.
  vez.proxima(db, primeira.numero);
  vez.proxima(db, segunda.numero);
  expect(vez.getSnapshot()).toBe(segunda);
  expect(groupWordCount(db, sessionId).remaining).toBe(0);
});

it('continua depois de recarregar e some ao encerrar (RF-14.9)', () => {
  const db = createTestDatabase();
  const sessionId = createSession(db, 'Mesa', ['Ana', 'Bia']);
  addDictionaryWords(db, [
    { text: 'Titanic', category: 'Filmes', hint: null, forbidden: ['gelo'] },
  ]);
  const origem = { tipo: 'dicionario', categoria: 'Filmes', proibidas: true } as const;
  const antes = abrirApp();
  antes.comecar(db, { ...sala, sessionId, origem });
  antes.mostrarAqui();

  const depois = abrirApp();
  expect(depois.getSnapshot()).toEqual(antes.getSnapshot());
  expect(depois.getSnapshot()).toMatchObject({
    aqui: true,
    palavra: { texto: 'Titanic', categoria: 'Filmes', proibidas: ['gelo'] },
  });
  // RF-08.3: a única palavra da categoria já saiu, então a lista recomeça.
  depois.proxima(db, depois.getSnapshot()!.numero);
  expect(depois.getSnapshot()).toMatchObject({ recomecou: true, acabou: false });

  depois.encerrar();
  expect(abrirApp().getSnapshot()).toBeNull();
});
