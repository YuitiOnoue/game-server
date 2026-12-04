import { router } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { SessionCard } from '@/components/session-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { players, sessions } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { archivedSessionsQuery } from '@/db/sessions-repository';
import { formatDateTime, formatPlayerCount } from '@/domain/session';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';

/** Sessões arquivadas: somente consulta e exclusão (RF-01.5). */
export default function ArchivedSessionsScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const archived = useDbQuery(() => archivedSessionsQuery(db).all(), [sessions, players]);

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={archived}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.content, bottomInset]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <SessionCard
            name={item.name}
            details={`${formatPlayerCount(item.playerCount)} · encerrada em ${
              item.archivedAt ? formatDateTime(item.archivedAt) : '—'
            }`}
            onPress={() =>
              router.push({ pathname: '/arquivadas/[id]', params: { id: String(item.id) } })
            }
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.center}>
              Nenhuma sessão arquivada
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.center}>
              Sessões encerradas aparecem aqui para consulta.
            </ThemedText>
          </View>
        }
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
  },
  separator: {
    height: Spacing.three,
  },
  empty: {
    paddingTop: Spacing.six,
    gap: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
});
