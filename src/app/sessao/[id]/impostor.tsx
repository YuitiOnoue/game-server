import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { ImpostorScoreboard } from '@/components/impostor/scoreboard';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { finishedImpostorGamesQuery, remainingWordsQuery } from '@/db/impostor-repository';
import { impostorGames, impostorWords, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { canOfferImpostor, impostorStandings } from '@/domain/impostor';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

/**
 * Placar do Impostor na sessão (IMP-07.2) e banco de palavras dos jogadores (IMP-03.6).
 * A partida começa e é configurada na Partida offline ou online (IMP-01.8).
 */
export default function ImpostorScoreScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const playerColors = usePlayerColors(sessionId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const finished = useDbQuery(
    () =>
      finishedImpostorGamesQuery(db, sessionId)
        .all()
        .map((g) => g.state),
    [impostorGames],
    sessionId,
  );
  const remaining = useDbQuery(
    () => remainingWordsQuery(db, sessionId).get()?.count ?? 0,
    [impostorWords],
    sessionId,
  );
  const names = Object.fromEntries(players.map((p) => [p.id, p.name]));
  const standings = impostorStandings(finished, names);

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        {standings.length > 0 ? (
          <ImpostorScoreboard colors={playerColors} standings={standings} />
        ) : (
          <ThemedText themeColor="textSecondary">Ninguém pontuou no Impostor ainda.</ThemedText>
        )}

        {/* IMP-03.6: banco de palavras dos jogadores. */}
        {canOfferImpostor(players.length) && (
          <>
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">Palavras dos jogadores</ThemedText>
              <ThemedText
                themeColor="textSecondary"
                accessibilityLabel={`Palavras restantes: ${remaining}`}>
                {remaining === 0
                  ? 'Nenhuma palavra guardada.'
                  : `${remaining} ${remaining === 1 ? 'palavra restante' : 'palavras restantes'}.`}
              </ThemedText>
            </View>
            <PrimaryButton
              icon="text-box-plus-outline"
              label="Nova rodada de palavras"
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/sessao/[id]/impostor-palavras',
                  params: { id: String(sessionId) },
                })
              }
            />
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
