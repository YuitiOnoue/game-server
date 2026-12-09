import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { getDatabase, type Database } from '@/db/client';

const DatabaseContext = createContext<Database | null>(null);

/** Banco já aberto e migrado. Só pode ser usado abaixo do DatabaseProvider. */
export function useDatabase(): Database {
  const db = use(DatabaseContext);
  if (!db) throw new Error('useDatabase precisa estar dentro de <DatabaseProvider>.');
  return db;
}

type State =
  { status: 'loading' } | { status: 'ready'; db: Database } | { status: 'error'; message: string };

/** Abre o banco e aplica as migrações antes de renderizar o app. */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getDatabase().then(
      (db) => active && setState({ status: 'ready', db }),
      (error: unknown) =>
        active &&
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : String(error),
        }),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  if (state.status === 'error') {
    return (
      <ThemedView style={styles.center}>
        <ThemedText type="subtitle">Erro ao abrir os dados</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.text}>
          {state.message}
        </ThemedText>
        <PrimaryButton
          icon={ACTION_ICONS.tentarDeNovo}
          label="Tentar de novo"
          onPress={() => {
            setState({ status: 'loading' });
            setAttempt((n) => n + 1);
          }}
        />
      </ThemedView>
    );
  }

  if (state.status === 'loading') {
    return (
      <ThemedView style={styles.center}>
        <ActivityIndicator size="large" />
      </ThemedView>
    );
  }

  return <DatabaseContext value={state.db}>{children}</DatabaseContext>;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  text: {
    textAlign: 'center',
  },
});
