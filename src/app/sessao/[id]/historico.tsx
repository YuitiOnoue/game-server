import { useLocalSearchParams } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { RollHistoryText } from '@/components/roll-result';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useDatabase } from '@/components/database-provider';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { rollHistoryQuery } from '@/db/dice-repository';
import { diceRolls } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { formatRoll } from '@/domain/dice';
import { formatDateTime } from '@/domain/session';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

/** Histórico de jogadas de dados da sessão, da mais recente para a mais antiga (RF-06.11). */
export default function RollHistoryScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const rolls = useDbQuery(() => rollHistoryQuery(db, sessionId).all(), [diceRolls], sessionId);

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={rolls}
        keyExtractor={(roll) => String(roll.id)}
        contentContainerStyle={[styles.content, bottomInset]}
        ListEmptyComponent={
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            Nenhuma jogada nesta sessão ainda.
          </ThemedText>
        }
        renderItem={({ item }) => (
          <View
            style={[styles.item, { backgroundColor: theme.backgroundElement }]}
            accessible
            accessibilityLabel={`${formatRoll(item.groups)}${item.total !== null ? ` · Soma: ${item.total}` : ''}`}>
            <View style={styles.itemHeader}>
              <ThemedText type="small" themeColor="textSecondary">
                {formatDateTime(item.createdAt)}
              </ThemedText>
              {item.total !== null && <ThemedText type="smallBold">Soma: {item.total}</ThemedText>}
            </View>
            <RollHistoryText groups={item.groups} colors={colors} />
          </View>
        )}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.two,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.five,
  },
  item: {
    padding: Spacing.three,
    borderRadius: 12,
    gap: Spacing.one,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
});
