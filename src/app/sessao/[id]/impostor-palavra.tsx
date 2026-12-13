import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { openImpostorGame } from '@/components/impostor/navigation';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  ImpostorError,
  impostorErrorMessage,
  loadStartConfig,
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
import { lerPalavraOnline } from '@/domain/online/impostor';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { usePalavrasOnline } from '@/hooks/use-palavras-online';

/**
 * O mestre escreve a palavra e a dica em segredo (IMP-03.4), depois de deslizar
 * para revelar. Confirmar sorteia os impostores e começa a distribuição (IMP-02).
 * Com o mestre conectado na sala online, ele escreve no próprio aparelho (IMP-10.3).
 */
export default function ImpostorWordScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const [config] = useState(() => loadStartConfig(db, sessionId));
  const master = players.find((p) => p.id === config.masterId);

  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [hint, setHint] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aqui, setAqui] = useState(false);
  const [remoto, setRemoto] = useState({ erro: null as string | null, tentativa: 0 });
  useHideSecret(() => setOpen(false));

  /** Começa a partida com a palavra; devolve a mensagem de erro, se houver. */
  const start = (text: string, hintText: string): string | null => {
    const prepared = prepareWord(config, text, hintText);
    if (!prepared.ok) return wordErrorMessage[prepared.error];
    let gameId: number;
    try {
      gameId = startImpostorGame(db, sessionId, prepared.word);
    } catch (e) {
      if (e instanceof ImpostorError) return impostorErrorMessage(e.code);
      throw e;
    }
    setOpen(false);
    openImpostorGame(sessionId, gameId);
    return null;
  };

  const { vinculados, hostId } = usePalavrasOnline(
    sessionId,
    (jogador) =>
      master && jogador === master.id && !aqui
        ? {
            tela: 'impostor-escrever',
            nome: master.name,
            quem: 'mestre',
            dicaObrigatoria: config.impostorGetsHint,
            ...remoto,
          }
        : null,
    (jogador, dados) => {
      const palavra = lerPalavraOnline(dados);
      if (!master || jogador !== master.id || aqui || !palavra) return;
      const erro = start(palavra.palavra, palavra.dica);
      if (erro) setRemoto((r) => ({ erro, tentativa: r.tentativa + 1 }));
    },
  );

  if (!master) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">{configErrorMessage.missingMaster}</ThemedText>
      </ThemedView>
    );
  }

  const confirm = () => setError(start(word, hint));

  if (!aqui && vinculados.includes(master.id)) {
    return (
      <ThemedView style={styles.container}>
        <RemoteWait
          title="O mestre escreve a palavra no próprio celular"
          progress="Ninguém mais vê a palavra."
          waitingFor={[{ name: master.name, color: colors[master.id] }]}
          onUseThisPhone={() => setAqui(true)}
          useThisPhoneLabel="Escrever neste celular"
        />
      </ThemedView>
    );
  }

  if (!open) {
    return (
      <ThemedView style={styles.container}>
        <PassPhone
          own={hostId === master.id}
          fallback={aqui && vinculados.includes(master.id)}
          name={master.name}
          color={colors[master.id]}
          note="O mestre escreve a palavra secreta sem que ninguém veja."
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
          <PrimaryButton icon={ACTION_ICONS.confirmar} label="Confirmar" onPress={confirm} />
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
    ...ScreenContent,
    gap: Spacing.three,
  },
});
