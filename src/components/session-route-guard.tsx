import { Redirect, useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';

import { useDatabase } from '@/components/database-provider';
import { NotFound } from '@/components/not-found';
import { sessions } from '@/db/schema';
import { sessionByIdQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';

/** RF-01.5: rotas do menu antigo só abrem as ferramentas de uma sessão ativa. */
export function SessionRouteGuard({ id, children }: { id: unknown; children: ReactNode }) {
  const focused = useIsFocused();
  const db = useDatabase();
  const sessionId = typeof id === 'string' ? Number(id) : NaN;
  const session = useDbQuery(
    () => (Number.isSafeInteger(sessionId) ? sessionByIdQuery(db, sessionId).get() : undefined),
    [sessions],
    sessionId,
  );

  if (!session) return <NotFound title="Sessão" message="Sessão não encontrada." />;
  if (session.status === 'archived') {
    return focused ? (
      <Redirect href={{ pathname: '/arquivadas/[id]', params: { id: String(sessionId) } }} />
    ) : null;
  }
  return children;
}
