import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { SessionCard } from '@/components/session-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { players, sessions } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { openSessionsQuery } from '@/db/sessions-repository';
import { formatDateTime, formatPlayerCount, sortByRecentActivity } from '@/domain/session';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';

/**
 * Lista de sessões abertas (RF-01.11). É sempre exibida, mesmo com uma única sessão.
 * A sessão mais recente é a ativa.
 */
export default function OpenSessionsScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const data = useDbQuery(() => openSessionsQuery(db).all(), [sessions, players]);
  const sorted = useMemo(() => sortByRecentActivity(data), [data]);

  const openSession = (id: number) => {
    // Volta para a tela inicial antes de abrir, para o "voltar" não acumular sessões.
    router.dismissAll();
    router.push({ pathname: '/sessao/[id]', params: { id: String(id) } });
  };

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={sorted}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.content, bottomInset]}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item, index }) => (
          <SessionCard
            name={item.name}
            details={`${formatPlayerCount(item.playerCount)} · criada em ${formatDateTime(item.createdAt)}`}
            badge={index === 0 ? 'Atual' : undefined}
            onPress={() => openSession(item.id)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.center}>
              Nenhuma sessão aberta
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.center}>
              Crie uma sessão para começar.
            </ThemedText>
            <PrimaryButton label="Iniciar sessão" onPress={() => router.replace('/sessao/nova')} />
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
