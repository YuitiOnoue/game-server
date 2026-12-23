import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { ListRow } from '@/components/list-row';
import { InlinePlayerNames } from '@/components/player-color-mark';
import { MarkedParticipantText } from '@/components/participant-text';
import { usePlayerColors, type PlayerColorMap } from '@/hooks/use-player-colors';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { HISTORY_TABLES, loadHistory } from '@/db/history-repository';
import { useDbQuery } from '@/db/use-db-query';
import { filterHistory, historyGames, type HistoryEntry } from '@/domain/history';
import { formatDateTime } from '@/domain/session';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

const ALL = '';

/**
 * Histórico de partidas da sessão (RF-09.3), com filtro por jogo quando há mais de um
 * jogo na lista. Com alguma partida do Impostor, o topo leva ao placar dele (IMP-07.2).
 */
export function MatchHistory({ sessionId }: { sessionId: number }) {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const colors = usePlayerColors(sessionId);
  const entries = useDbQuery(() => loadHistory(db, sessionId), HISTORY_TABLES, sessionId);
  const games = historyGames(entries);
  const [game, setGame] = useState(ALL);
  const selected = games.includes(game) ? game : ALL;
  const shown = filterHistory(entries, selected === ALL ? null : selected);
  const hasImpostor = entries.some((e) => e.kind === 'impostor');

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={shown}
        keyExtractor={(item) => item.key}
        contentContainerStyle={[styles.content, bottomInset]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          hasImpostor || games.length > 1 ? (
            <View style={styles.filter}>
              {hasImpostor && (
                <ListRow
                  title="Placar do Impostor"
                  detail="Pontos acumulados e palavras restantes"
                  onPress={() =>
                    router.push({
                      pathname: '/sessao/[id]/impostor',
                      params: { id: String(sessionId) },
                    })
                  }
                />
              )}
              {games.length > 1 && (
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
              )}
            </View>
          ) : undefined
        }
        renderItem={({ item }) => <HistoryCard entry={item} colors={colors} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.center}>
              Nenhuma partida ainda
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.center}>
              Partidas encerradas nesta sessão aparecem aqui, com o jogo, quem jogou e o resultado.
            </ThemedText>
          </View>
        }
      />
    </ThemedView>
  );
}

function HistoryCard({ entry, colors }: { entry: HistoryEntry; colors: PlayerColorMap }) {
  const theme = useTheme();
  const when = formatDateTime(entry.at);
  const label = `${entry.game}, ${when}. ${entry.result}.`;
  const { pearlsId } = entry;
  const content = (
    <>
      <View style={styles.header}>
        <ThemedText type="smallBold" style={styles.game} numberOfLines={1}>
          {entry.game}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {when}
        </ThemedText>
      </View>
      <ThemedText type="subtitle" style={styles.result} accessibilityLabel={entry.result}>
        {entry.resultParts ? (
          <MarkedParticipantText parts={entry.resultParts} colors={colors} />
        ) : (
          entry.result
        )}
      </ThemedText>
      {entry.details.map((line, i) => (
        <ThemedText key={line} type="small" accessibilityLabel={line}>
          {entry.detailParts?.[i] ? (
            <MarkedParticipantText parts={entry.detailParts[i]} colors={colors} />
          ) : (
            line
          )}
        </ThemedText>
      ))}
      <ThemedText type="small" themeColor="textSecondary">
        <InlinePlayerNames
          names={entry.participants.map((name, i) => ({
            name,
            color: colors[entry.participantIds?.[i] ?? -1],
          }))}
          lastSeparator=" e "
        />
      </ThemedText>
    </>
  );
  const card = [styles.card, { backgroundColor: theme.backgroundElement }];
  if (pearlsId === undefined) {
    return (
      <View accessible accessibilityLabel={label} style={card}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} Ver Pérolas da partida`}
      onPress={() =>
        router.push({
          pathname: '/sessao/[id]/adivinhe-a-frase-perolas',
          params: { id: String(entry.sessionId), resultado: String(pearlsId) },
        })
      }
      style={({ pressed }) => [card, pressed && styles.pressed]}>
      {content}
      <View style={styles.open}>
        <ThemedText type="smallBold">Ver Pérolas da partida</ThemedText>
        <MaterialCommunityIcons name="chevron-right" size={28} color={theme.textSecondary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { ...ScreenContent },
  filter: { paddingBottom: Spacing.three, gap: Spacing.three },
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
  open: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pressed: { opacity: 0.75 },
  game: { flexShrink: 1 },
  result: { fontSize: 22, lineHeight: 28 },
  empty: { paddingTop: Spacing.six, gap: Spacing.three },
  center: { textAlign: 'center' },
});
