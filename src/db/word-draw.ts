import { availableCategory, categoriesOf } from '../domain/dictionary';
import { palavraDoDicionario, type OrigemPalavras, type Sorteio } from '../domain/online/palavras';
import type { Random } from '../domain/random';
import { dictionaryWordsQuery, drawDictionaryWord } from './dictionary-repository';
import { drawGroupWord, groupWordCount } from './group-words-repository';
import type { AppDatabase as Database } from './types';

/** RF-08.8: sorteia a próxima palavra de Palavras, neste celular ou para um aparelho da sala. */
export function drawToolWord(
  db: Database,
  sessionId: number,
  origem: OrigemPalavras,
  random: Random = Math.random,
): Sorteio | null {
  if (origem.tipo === 'grupo') {
    const texto = drawGroupWord(db, sessionId, random);
    if (texto === null) return null;
    const acabou = groupWordCount(db, sessionId).remaining === 0;
    return { palavra: { texto }, recomecou: false, acabou };
  }
  // Categoria apagada no meio do caminho volta para "Todas".
  const category = availableCategory(
    origem.categoria,
    categoriesOf(dictionaryWordsQuery(db).all()),
  );
  const result = drawDictionaryWord(db, sessionId, { category }, random);
  return (
    result && {
      palavra: palavraDoDicionario(result.word, origem.proibidas),
      recomecou: result.restarted,
      acabou: false,
    }
  );
}
