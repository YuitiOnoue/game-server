import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { markSessionOpened, sessionByIdQuery, sessionPlayersQuery } from '@/db/sessions-repository';
import { useTheme } from '@/hooks/use-theme';

const comingSoon = () =>
  Alert.alert('Em breve', 'Esta função chega nas próximas entregas da Fase 1.');

/** Menu principal da sessão (docs/requisitos.md §7.1). */
export default function SessionMenuScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);

  const { data: sessionRows } = useLiveQuery(sessionByIdQuery(db, sessionId), [sessionId]);
  const { data: players } = useLiveQuery(sessionPlayersQuery(db, sessionId), [sessionId]);
  const session = sessionRows[0];

  // Abrir a sessão a torna a sessão ativa (RF-01.11).
  useEffect(() => {
    if (Number.isFinite(sessionId)) markSessionOpened(db, sessionId);
  }, [db, sessionId]);

  if (!session) {
    return (
      <ThemedView style={styles.center}>
        <Stack.Screen options={{ title: 'Sessão' }} />
        <ThemedText themeColor="textSecondary">Sessão não encontrada.</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: session.name }} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Jogadores ({players.length})</ThemedText>
          <View style={styles.chips}>
            {players.map((player) => (
              <View
                key={player.id}
                style={[styles.chip, { backgroundColor: theme.backgroundSelected }]}>
                <ThemedText>{player.name}</ThemedText>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.menu}>
          {/* RF-02.6: "Sortear times" só aparece com 2 ou mais jogadores. */}
          {players.length >= 2 && <PrimaryButton label="Sortear times" onPress={comingSoon} />}
          <PrimaryButton label="Dados e moeda" onPress={comingSoon} />
          <PrimaryButton
            label="Jogadores"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/sessao/[id]/jogadores', params: { id: String(sessionId) } })
            }
          />
          <PrimaryButton
            label="Trocar sessão"
            variant="secondary"
            onPress={() => router.push('/sessoes')}
          />
          <PrimaryButton label="Encerrar sessão" variant="secondary" onPress={comingSoon} />
        </View>
      </ScrollView>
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
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.four,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: 999,
  },
  menu: {
    gap: Spacing.three,
  },
});
