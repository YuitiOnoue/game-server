import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { fodinhaGameQuery } from '@/db/fodinha-repository';
import { fodinhaGames } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { formatLivesDelta } from '@/domain/fodinha';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { InlinePlayerName } from '@/components/player-color-mark';
import { useTheme } from '@/hooks/use-theme';

/** FOD-04: rodadas fechadas da Fodinha, da mais recente para a primeira. Só consulta. */
export default function FodinhaRoundsScreen() {
  const theme = useTheme();
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const game = useDbQuery(
    () => fodinhaGameQuery(db, sessionId).get() ?? null,
    [fodinhaGames],
    sessionId,
  );

  if (!game) return <NotFound message="Nenhuma Fodinha em andamento." title="Rodadas" />;

  const rounds = [...game.state.rounds].reverse();

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Rodadas' }} />
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        {rounds.length === 0 && (
          <Notice text='Nenhuma rodada fechada ainda. Use "Fechar rodada" ao fim de cada mão.' />
        )}
        {rounds.map((round) => (
          <View
            key={round.number}
            style={[styles.card, { backgroundColor: theme.backgroundElement }]}
            accessibilityLabel={`Rodada ${round.number}`}>
            <ThemedText type="subtitle">Rodada {round.number}</ThemedText>
            <View style={[styles.row, styles.header, { borderColor: theme.border }]}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.name}>
                Jogador
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.number}>
                Apostou
              </ThemedText>
              {round.results.some((result) => result.roundsMade !== undefined) && (
                <ThemedText type="small" themeColor="textSecondary" style={styles.number}>
                  Rounds feitos
                </ThemedText>
              )}
              <ThemedText type="small" themeColor="textSecondary" style={styles.number}>
                Vidas
              </ThemedText>
            </View>
            {round.results.map((result) => (
              <View
                key={result.playerId}
                style={styles.row}
                accessibilityLabel={`${result.name}: apostou ${result.bet}${result.roundsMade === undefined ? '' : `, rounds feitos ${result.roundsMade}`}, vidas ${formatLivesDelta(result.livesDelta)}`}>
                <ThemedText type="smallBold" numberOfLines={1} style={styles.name}>
                  <InlinePlayerName name={result.name} color={colors[result.playerId]} />
                </ThemedText>
                <ThemedText style={styles.number}>{result.bet}</ThemedText>
                {result.roundsMade !== undefined && (
                  <ThemedText style={styles.number}>{result.roundsMade}</ThemedText>
                )}
                <ThemedText
                  style={styles.number}
                  themeColor={result.livesDelta < 0 ? 'danger' : undefined}>
                  {formatLivesDelta(result.livesDelta)}
                </ThemedText>
              </View>
            ))}
          </View>
        ))}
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: Spacing.one,
  },
  name: {
    flex: 1,
    minWidth: 0,
  },
  number: {
    width: 60,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
