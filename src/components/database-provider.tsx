import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { getDatabase, type Database } from '@/db/client';
import {
  askOtherTabToRelease,
  claimTab,
  clearPausedTab,
  isPausedTab,
  retryWhileFileBusy,
} from '@/db/single-tab';

const DatabaseContext = createContext<Database | null>(null);

/** Banco já aberto e migrado. Só pode ser usado abaixo do DatabaseProvider. */
export function useDatabase(): Database {
  const db = use(DatabaseContext);
  if (!db) throw new Error('useDatabase precisa estar dentro de <DatabaseProvider>.');
  return db;
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; db: Database }
  | { status: 'error'; message: string }
  // Versão web, uma aba por vez (RF-15.12):
  | { status: 'busy' } // outra aba está com o app
  | { status: 'paused' } // esta aba perdeu a vez para outra
  | { status: 'waiting'; slow: boolean }; // pediu a vez e espera a outra aba soltar

/** Espera pela página anterior que ainda está saindo, ao recarregar. */
const RELOAD_WAIT_MS = 1500;
/** Depois disso, a tela de espera sugere fechar a outra aba. */
const SLOW_RELEASE_MS = 5000;

/** Abre o banco e aplica as migrações antes de renderizar o app. */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });

  const open = useCallback(() => {
    setState({ status: 'loading' });
    retryWhileFileBusy(getDatabase).then(
      (db) => setState({ status: 'ready', db }),
      (error: unknown) =>
        setState({
          status: 'error',
          message: error instanceof Error ? error.message : String(error),
        }),
    );
  }, []);

  useEffect(() => {
    // O estado da aba só existe no navegador: lido depois de montar, para bater com o HTML do servidor.
    const paused = Promise.resolve(isPausedTab());
    paused.then(async (isPaused) => {
      if (isPaused) return setState({ status: 'paused' });
      // Sem trava entre abas (erro), abre como antes.
      const claimed = await claimTab(RELOAD_WAIT_MS).catch(() => true);
      if (claimed) open();
      else setState({ status: 'busy' });
    });
  }, [open]);

  const useHere = () => {
    clearPausedTab();
    setState({ status: 'waiting', slow: false });
    const slowTimer = setTimeout(
      () => setState((s) => (s.status === 'waiting' ? { status: 'waiting', slow: true } : s)),
      SLOW_RELEASE_MS,
    );
    askOtherTabToRelease();
    // Fica na fila até a outra aba recarregar pausada ou ser fechada.
    claimTab().then(
      () => {
        clearTimeout(slowTimer);
        open();
      },
      () => {
        clearTimeout(slowTimer);
        open();
      },
    );
  };

  if (state.status === 'error') {
    return (
      <ThemedView style={styles.center}>
        <ThemedText type="subtitle">Erro ao abrir os dados</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.text}>
          {state.message}
        </ThemedText>
        <PrimaryButton icon={ACTION_ICONS.tentarDeNovo} label="Tentar de novo" onPress={open} />
      </ThemedView>
    );
  }

  if (state.status === 'busy' || state.status === 'paused') {
    const busy = state.status === 'busy';
    return (
      <ThemedView style={styles.center}>
        <ThemedText type="subtitle" style={styles.text}>
          {busy ? 'O app está aberto em outra aba' : 'O app foi aberto em outra aba'}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.text}>
          {busy
            ? 'Os dados só podem ser usados em uma aba por vez. Toque em Usar aqui para trazer o app para esta aba; a outra fica pausada.'
            : 'Esta aba ficou pausada, porque os dados só podem ser usados em uma aba por vez. Toque em Usar aqui para voltar a usar o app nesta aba.'}
        </ThemedText>
        <PrimaryButton icon={ACTION_ICONS.usarAqui} label="Usar aqui" onPress={useHere} />
      </ThemedView>
    );
  }

  if (state.status === 'loading' || state.status === 'waiting') {
    return (
      <ThemedView style={styles.center}>
        <ActivityIndicator size="large" />
        {state.status === 'waiting' && state.slow ? (
          <ThemedText themeColor="textSecondary" style={styles.text}>
            A outra aba não respondeu. Feche a outra aba do app e ele abre aqui sozinho.
          </ThemedText>
        ) : null}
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
