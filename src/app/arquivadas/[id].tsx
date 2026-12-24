import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { PlayerChips } from '@/components/player-chips';
import { NotFound } from '@/components/not-found';
import { PrimaryButton } from '@/components/primary-button';
import { SessionSummaryView } from '@/components/session-summary';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  deleteArchivedSession,
  sessionByIdQuery,
  sessionPlayersQuery,
} from '@/db/sessions-repository';
import { finishedImpostorGamesQuery } from '@/db/impostor-repository';
import { sessionMatchesQuery } from '@/db/matches-repository';
import { sessionQseResultsQuery } from '@/db/qse-repository';
import { sessionExternalResultsQuery, toExternalResult } from '@/db/external-results-repository';
import {
  externalResults,
  impostorGames,
  matches,
  players as playersTable,
  qseResults,
  sessions,
} from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { impostorStandings } from '@/domain/impostor';
import { formatDateTime } from '@/domain/session';
import { ImpostorScoreboard } from '@/components/impostor/scoreboard';
import { buildSessionSummary, type SummaryEntry } from '@/domain/summary';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

/** Consulta de uma sessão arquivada, somente leitura, com opção de excluir (RF-01.5). */
export default function ArchivedSessionScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const sessionRows = useDbQuery(
    () => sessionByIdQuery(db, sessionId).all(),
    [sessions],
    sessionId,
  );
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const playerColors = usePlayerColors(sessionId);
  // Partidas do app e resultados de jogos fora do app (RF-02.10) e de Quem sou eu?, na ordem em que aconteceram.
  const summaryEntries = useDbQuery(
    () =>
      [
        ...sessionMatchesQuery(db, sessionId)
          .all()
          .map((m) => ({ at: m.createdAt.getTime(), entry: m.state as SummaryEntry })),
        ...sessionExternalResultsQuery(db, sessionId)
          .all()
          .map((r) => ({ at: r.createdAt.getTime(), entry: { external: toExternalResult(r) } })),
        ...sessionQseResultsQuery(db, sessionId)
          .all()
          .map((r) => ({ at: r.createdAt.getTime(), entry: { qse: r.placement } })),
      ]
        .sort((a, b) => a.at - b.at)
        .map((e) => e.entry),
    [matches, externalResults, qseResults],
    sessionId,
  );
  const impostorStates = useDbQuery(
    () =>
      finishedImpostorGamesQuery(db, sessionId)
        .all()
        .map((g) => g.state),
    [impostorGames],
    sessionId,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const session = sessionRows[0];

  if (!session || session.status !== 'archived') {
    return <NotFound message="Sessão não encontrada." title="Sessão arquivada" />;
  }

  const remove = () => {
    setConfirmDelete(false);
    deleteArchivedSession(db, sessionId);
    router.back();
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: session.name }} />
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Sessão encerrada</ThemedText>
          <ThemedText themeColor="textSecondary">
            Criada em {formatDateTime(session.createdAt)}
          </ThemedText>
          {session.archivedAt && (
            <ThemedText themeColor="textSecondary">
              Encerrada em {formatDateTime(session.archivedAt)}
            </ThemedText>
          )}
        </View>

        <SessionSummaryView
          colors={playerColors}
          summary={buildSessionSummary(
            summaryEntries,
            Object.fromEntries(players.map((p) => [p.id, p.name])),
          )}
        />
        {/* IMP-07.2: pontos do Impostor no resumo da sessão. */}
        <ImpostorScoreboard
          colors={playerColors}
          standings={impostorStandings(
            impostorStates,
            Object.fromEntries(players.map((p) => [p.id, p.name])),
          )}
        />

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Jogadores ({players.length})</ThemedText>
          <PlayerChips
            names={players.map((p) => p.name)}
            colors={players.map((p) => playerColors[p.id])}
          />
        </View>

        <PrimaryButton
          icon={ACTION_ICONS.excluir}
          label="Excluir sessão"
          variant="danger"
          onPress={() => setConfirmDelete(true)}
        />
      </ScrollView>

      <ConfirmDialog
        visible={confirmDelete}
        title="Excluir sessão?"
        message={`"${session.name}" e todos os seus dados serão apagados. Essa ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        tone="danger"
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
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
    gap: Spacing.four,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
