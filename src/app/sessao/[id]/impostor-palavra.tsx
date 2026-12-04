import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import {
  ImpostorError,
  loadImpostorConfig,
  startImpostorGame,
} from '@/db/impostor-repository';
import { players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import {
  configErrorMessage,
  MAX_HINT_LENGTH,
  MAX_WORD_LENGTH,
  prepareWord,
  wordErrorMessage,
} from '@/domain/impostor';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';

/**
 * O mestre escreve a palavra e a dica em segredo (IMP-03.4), depois de deslizar
 * para revelar. Confirmar sorteia os impostores e começa a distribuição (IMP-02).
 */
export default function ImpostorWordScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const [config] = useState(() => loadImpostorConfig(db, sessionId));
  const master = players.find((p) => p.id === config.masterId);

  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [hint, setHint] = useState('');
  const [error, setError] = useState<string | null>(null);
  useHideSecret(() => setOpen(false));

  if (!master) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">{configErrorMessage.missingMaster}</ThemedText>
      </ThemedView>
    );
  }

  const confirm = () => {
    const prepared = prepareWord(config, word, hint);
    if (!prepared.ok) {
      setError(wordErrorMessage[prepared.error]);
      return;
    }
    let gameId: number;
    try {
      gameId = startImpostorGame(db, sessionId, prepared.word);
    } catch (e) {
      if (e instanceof ImpostorError) {
        setError(
          e.code === 'alreadyPlaying'
            ? 'Já existe uma partida de Impostor em andamento nesta sessão.'
            : configErrorMessage[e.code],
        );
        return;
      }
      throw e;
    }
    setOpen(false);
    router.dismissTo({ pathname: '/sessao/[id]/impostor', params: { id: String(sessionId) } });
    router.push({
      pathname: '/sessao/[id]/impostor-partida',
      params: { id: String(sessionId), gameId: String(gameId) },
    });
  };

  if (!open) {
    return (
      <ThemedView style={styles.container}>
        <PassPhone
          name={master.name}
          note="O mestre escreve a palavra secreta sem que ninguém veja."
          onReveal={() => setOpen(true)}
        />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView contentContainerStyle={[styles.content, bottomInset]} keyboardShouldPersistTaps="handled">
          <ThemedText type="subtitle">Palavra secreta</ThemedText>
          <TextField
            value={word}
            onChangeText={(text) => {
              setWord(text);
              setError(null);
            }}
            maxLength={MAX_WORD_LENGTH}
            autoFocus
            autoCorrect={false}
            accessibilityLabel="Palavra secreta"
            placeholder="Ex.: Praia"
          />
          <ThemedText type="smallBold">
            {config.impostorGetsHint ? 'Dica para o impostor' : 'Dica (opcional)'}
          </ThemedText>
          <TextField
            value={hint}
            onChangeText={(text) => {
              setHint(text);
              setError(null);
            }}
            maxLength={MAX_HINT_LENGTH}
            autoCorrect={false}
            onSubmitEditing={confirm}
            accessibilityLabel="Dica"
            placeholder="Ex.: Verão"
          />
          <ThemedText type="small" themeColor="textSecondary">
            {config.impostorGetsHint
              ? 'A dica ajuda o impostor a disfarçar sem entregar a palavra.'
              : 'O impostor não vai receber a dica nesta partida.'}
          </ThemedText>
          {error && <ThemedText themeColor="danger">{error}</ThemedText>}
          <PrimaryButton label="Confirmar" onPress={confirm} />
        </ScrollView>
      </KeyboardAvoidingScreen>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
});
