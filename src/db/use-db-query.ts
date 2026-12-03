import { getTableName } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';

/**
 * Executa uma consulta síncrona e a refaz quando qualquer das tabelas informadas muda.
 *
 * Diferente do `useLiveQuery` do Drizzle, que só observa a tabela principal da consulta
 * (ignorando joins) e começa com uma lista vazia, aqui os dados já existem na primeira
 * renderização e todas as tabelas relevantes são observadas.
 *
 * @param run consulta síncrona (ex.: `() => query.all()`)
 * @param tables tabelas cujas mudanças devem refazer a consulta
 * @param key valor que, ao mudar, também refaz a consulta (ex.: id da sessão)
 */
export function useDbQuery<T>(
  run: () => T,
  tables: readonly SQLiteTable[],
  key: string | number = '',
): T {
  const [version, setVersion] = useState(0);
  const tableNames = tables.map((table) => getTableName(table)).join(',');

  useEffect(() => {
    const names = new Set(tableNames.split(','));
    const subscription = addDatabaseChangeListener(({ tableName }) => {
      if (names.has(tableName)) setVersion((v) => v + 1);
    });
    return () => subscription.remove();
  }, [tableNames]);

  // `run` muda a cada renderização; a consulta só é refeita quando `key` ou as tabelas mudam.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => run(), [key, version]);
}
