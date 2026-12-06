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
  addImpostorWord,
  ImpostorError,
  impostorErrorMessage,
  startImpostorGameFromBank,
} from '@/db/impostor-repository';
import { players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import {
  MAX_HINT_LENGTH,
  MAX_WORD_LENGTH,
  prepareBankWord,
  wordErrorMessage,
} from '@/domain/impostor';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';

/**
 * Rodada de palavras (IMP-03.1, IMP-03.6): o celular passa por todos os jogadores da
 * sessão, e cada um escreve uma palavra e uma dica em segredo. Cada palavra vai para
 * o banco da sessão assim que é salva. Com `iniciar=1`, começa a partida no fim.
 */
export default function ImpostorWordsRoundScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const { id, iniciar } = useLocalSearchParams<{ id: string; iniciar?: string }>();
  const sessionId = Number(id);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [hint, setHint] = useState('');
  const [error, setError] = useState<string | null>(null);
  useHideSecret(() => setOpen(false));
  const params = { id: String(sessionId) };
  const player = players[index];

  const finish = () => {
    if (iniciar !== '1') {
      router.back();
      return;
    }
    try {
      const gameId = startImpostorGameFromBank(db, sessionId);
      router.dismissTo({ pathname: '/sessao/[id]/impostor', params });
      router.push({
        pathname: '/sessao/[id]/impostor-partida',
        params: { ...params, gameId: String(gameId) },
      });
    } catch (e) {
      if (e instanceof ImpostorError) {
        setError(impostorErrorMessage(e.code));
        return;
      }
      throw e;
    }
  };

  const save = () => {
    if (!player) return;
    const prepared = prepareBankWord(word, hint, player.id);
    if (!prepared.ok) {
      setError(wordErrorMessage[prepared.error]);
      return;
    }
    addImpostorWord(db, sessionId, prepared.word);
    setWord('');
    setHint('');
    setError(null);
    setOpen(false);
    if (index + 1 >= players.length) finish();
    else setIndex(index + 1);
  };

  if (!player) {
    return (
      <ThemedView style={[styles.container, styles.center]}>
        {error && <ThemedText themeColor="danger">{error}</ThemedText>}
      </ThemedView>
    );
  }

  if (!open) {
    return (
      <ThemedView style={styles.container}>
        <PassPhone
          name={player.name}
          note={`Palavra ${index + 1} de ${players.length}. Escreva sem que ninguém veja.`}
          onReveal={() => setOpen(true)}
        />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingScreen>
        <ScrollView
          contentContainerStyle={[styles.content, bottomInset]}
          keyboardShouldPersistTaps="handled">
          <ThemedText type="subtitle">{player.name}, sua palavra</ThemedText>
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
          <ThemedText type="smallBold">Dica para o impostor</ThemedText>
          <TextField
            value={hint}
            onChangeText={(text) => {
              setHint(text);
              setError(null);
            }}
            maxLength={MAX_HINT_LENGTH}
            autoCorrect={false}
            onSubmitEditing={save}
            accessibilityLabel="Dica"
            placeholder="Ex.: Verão"
          />
          <ThemedText type="small" themeColor="textSecondary">
            Se a sua palavra for sorteada, você nunca vai ser o impostor nessa partida.
          </ThemedText>
          {error && <ThemedText themeColor="danger">{error}</ThemedText>}
          <PrimaryButton label="Salvar palavra" onPress={save} />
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
