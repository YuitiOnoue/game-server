import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { KeepAwake } from '@/components/keep-awake';
import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import {
  activeImpostorGameQuery,
  cancelImpostorGame,
  confirmImpostorReveal,
} from '@/db/impostor-repository';
import { impostorGames, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { nextToReveal, revealFor, type ImpostorGame } from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { useTheme } from '@/hooks/use-theme';

/** Partida de Impostor em andamento (IMP-02; rodadas e votação chegam na etapa 3b). */
export default function ImpostorGameScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const row = useDbQuery(
    () => activeImpostorGameQuery(db, sessionId).get() ?? null,
    [impostorGames],
    sessionId,
  );
  const [confirmEnd, setConfirmEnd] = useState(false);
  const nameOf = (playerId: PlayerId) =>
    players.find((p) => p.id === playerId)?.name ?? 'Jogador removido';

  if (!row) {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">Nenhuma partida de Impostor em andamento.</ThemedText>
      </ThemedView>
    );
  }

  const end = () => {
    setConfirmEnd(false);
    cancelImpostorGame(db, row.id);
    router.back();
  };

  return (
    <ThemedView style={styles.container}>
      <KeepAwake />
      {row.state.phase === 'distribution' ? (
        <Distribution
          game={row.state}
          nameOf={nameOf}
          onConfirm={() => confirmImpostorReveal(db, row.id)}
        />
      ) : (
        <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
          <ThemedText type="subtitle">Todos já sabem seu papel</ThemedText>
          <ThemedText themeColor="textSecondary">
            Comecem a rodada de dicas. A rodada com timer, a votação e o resultado chegam na
            próxima versão do app.
          </ThemedText>
          <PrimaryButton
            label="Encerrar partida"
            variant="secondary"
            onPress={() => setConfirmEnd(true)}
          />
        </ScrollView>
      )}

      <ConfirmDialog
        visible={confirmEnd}
        title="Encerrar partida?"
        message="A partida termina sem resultado e ninguém pontua."
        confirmLabel="Encerrar"
        onConfirm={end}
        onCancel={() => setConfirmEnd(false)}
      />
    </ThemedView>
  );
}

/**
 * Distribuição secreta (IMP-02.2): passe o celular, deslize, veja a palavra ou o
 * papel de impostor e confirme. O segredo nunca fica salvo como "aberto": ao
 * voltar ou minimizar, a tela volta para "Passe o celular" (IMP-08.2, IMP-09.1).
 */
function Distribution({
  game,
  nameOf,
  onConfirm,
}: {
  game: ImpostorGame;
  nameOf: (id: PlayerId) => string;
  onConfirm: () => void;
}) {
  const theme = useTheme();
  const [openFor, setOpenFor] = useState<PlayerId | null>(null);
  useHideSecret(() => setOpenFor(null));
  const playerId = nextToReveal(game);
  if (playerId == null) return null;

  if (openFor !== playerId) {
    return (
      <PassPhone
        name={nameOf(playerId)}
        note={`${game.revealed + 1} de ${game.participants.length}`}
        onReveal={() => setOpenFor(playerId)}
      />
    );
  }

  const reveal = revealFor(game, playerId);
  return (
    <View style={styles.reveal}>
      <ThemedText themeColor="textSecondary">{nameOf(playerId)}</ThemedText>
      {reveal.role === 'innocent' ? (
        <>
          <ThemedText themeColor="textSecondary">A palavra secreta é</ThemedText>
          <ThemedText type="title" style={styles.secret} accessibilityLabel={`Palavra secreta: ${reveal.word}`}>
            {reveal.word}
          </ThemedText>
        </>
      ) : (
        <>
          <ThemedText type="title" style={[styles.secret, { color: theme.danger }]}>
            Você é o impostor
          </ThemedText>
          {reveal.hint ? (
            <View style={[styles.hint, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText themeColor="textSecondary">Dica</ThemedText>
              <ThemedText type="subtitle" style={styles.textCenter} accessibilityLabel={`Dica: ${reveal.hint}`}>
                {reveal.hint}
              </ThemedText>
            </View>
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.textCenter}>
              Sem dica nesta partida. Ouça os outros e disfarce.
            </ThemedText>
          )}
        </>
      )}
      <ThemedText type="small" themeColor="textSecondary" style={styles.textCenter}>
        Memorize: depois de confirmar, não dá para ver de novo.
      </ThemedText>
      <View style={styles.button}>
        <PrimaryButton
          label="Confirmar"
          onPress={() => {
            setOpenFor(null);
            onConfirm();
          }}
        />
      </View>
    </View>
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
  textCenter: {
    textAlign: 'center',
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  reveal: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  secret: {
    textAlign: 'center',
  },
  hint: {
    alignSelf: 'stretch',
    alignItems: 'center',
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
  button: {
    alignSelf: 'stretch',
    marginTop: Spacing.four,
  },
});
