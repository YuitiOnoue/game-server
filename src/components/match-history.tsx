import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { HISTORY_TABLES, loadHistory } from '@/db/history-repository';
import { useDbQuery } from '@/db/use-db-query';
import { filterHistory, historyGames, type HistoryEntry } from '@/domain/history';
import { joinNames } from '@/domain/match';
import { formatDateTime } from '@/domain/session';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

const ALL = '';

/**
 * Histórico de partidas (RF-09): de todas as sessões, ou só de uma com `sessionId`
 * (RF-09.3). Filtro por jogo quando há mais de um jogo na lista.
 */
export function MatchHistory({ sessionId }: { sessionId?: number }) {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const entries = useDbQuery(() => loadHistory(db, sessionId), HISTORY_TABLES, sessionId ?? '');
  const games = historyGames(entries);
  const [game, setGame] = useState(ALL);
  const selected = games.includes(game) ? game : ALL;
  const shown = filterHistory(entries, selected === ALL ? null : selected);

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={shown}
        keyExtractor={(item) => item.key}
        contentContainerStyle={[styles.content, bottomInset]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          games.length > 1 ? (
            <View style={styles.filter}>
              <SegmentedControl
                label="Jogo"
                accessibilityLabel="Filtrar por jogo"
                wrap
                value={selected}
                onChange={setGame}
                options={[
                  { value: ALL, label: 'Todos' },
                  ...games.map((g) => ({ value: g, label: g })),
                ]}
              />
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <HistoryCard entry={item} showSession={sessionId === undefined} />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.center}>
              Nenhuma partida ainda
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.center}>
              Partidas encerradas aparecem aqui, com o jogo, quem jogou e o resultado.
            </ThemedText>
          </View>
        }
      />
    </ThemedView>
  );
}

function HistoryCard({ entry, showSession }: { entry: HistoryEntry; showSession: boolean }) {
  const theme = useTheme();
  const when = formatDateTime(entry.at);
  return (
    <View
      accessible
      accessibilityLabel={`${entry.game}, ${when}. ${entry.result}.`}
      style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.header}>
        <ThemedText type="smallBold" style={styles.game} numberOfLines={1}>
          {entry.game}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {when}
        </ThemedText>
      </View>
      <ThemedText type="subtitle" style={styles.result}>
        {entry.result}
      </ThemedText>
      {entry.details.map((line) => (
        <ThemedText key={line} type="small">
          {line}
        </ThemedText>
      ))}
      <ThemedText type="small" themeColor="textSecondary">
        {showSession ? `${entry.sessionName} · ` : ''}
        {joinNames(entry.participants)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { ...ScreenContent },
  filter: { paddingBottom: Spacing.three },
  separator: { height: Spacing.three },
  card: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
  game: { flexShrink: 1 },
  result: { fontSize: 22, lineHeight: 28 },
  empty: { paddingTop: Spacing.six, gap: Spacing.three },
  center: { textAlign: 'center' },
});
