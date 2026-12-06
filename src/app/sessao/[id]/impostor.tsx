import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import {
  activeImpostorGameQuery,
  cancelImpostorGame,
  finishedImpostorGamesQuery,
  remainingWordsQuery,
} from '@/db/impostor-repository';
import { impostorGames, impostorWords, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { canOfferImpostor, impostorStandings, MIN_PARTICIPANTS } from '@/domain/impostor';
import { ImpostorScoreboard } from '@/components/impostor/scoreboard';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

/** Menu do Impostor (docs/requisitos/jogos/impostor.md, fluxo de telas). */
export default function ImpostorMenuScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const active = useDbQuery(
    () => activeImpostorGameQuery(db, sessionId).get() ?? null,
    [impostorGames],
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
  const [confirmEnd, setConfirmEnd] = useState(false);
  const params = { id: String(sessionId) };

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Como funciona</ThemedText>
          <ThemedText>
            Todos recebem a mesma palavra secreta, menos o impostor. Cada um dá uma dica em voz
            alta, o grupo discute e vota em quem acha que é o impostor.
          </ThemedText>
        </View>

        {active ? (
          <>
            <PrimaryButton
              label="Continuar partida"
              onPress={() =>
                router.push({
                  pathname: '/sessao/[id]/impostor-partida',
                  params: { ...params, gameId: String(active.id) },
                })
              }
            />
            <PrimaryButton
              label="Encerrar partida"
              variant="danger"
              onPress={() => setConfirmEnd(true)}
            />
          </>
        ) : canOfferImpostor(players.length) ? (
          <PrimaryButton
            label="Nova partida"
            onPress={() => router.push({ pathname: '/sessao/[id]/impostor-configurar', params })}
          />
        ) : (
          <ThemedText themeColor="textSecondary">
            São precisos pelo menos {MIN_PARTICIPANTS} jogadores para jogar Impostor.
          </ThemedText>
        )}

        {/* IMP-03.6: banco de palavras dos jogadores. */}
        {canOfferImpostor(players.length) && (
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
        )}
        {canOfferImpostor(players.length) && (
          <PrimaryButton
            label="Nova rodada de palavras"
            variant="secondary"
            onPress={() => router.push({ pathname: '/sessao/[id]/impostor-palavras', params })}
          />
        )}

        <ImpostorScoreboard standings={impostorStandings(finished, names)} />
      </ScrollView>

      <ConfirmDialog
        visible={confirmEnd}
        title="Encerrar partida?"
        message="A partida termina sem resultado e ninguém pontua."
        confirmLabel="Encerrar"
        onConfirm={() => {
          setConfirmEnd(false);
          if (active) cancelImpostorGame(db, active.id);
        }}
        onCancel={() => setConfirmEnd(false)}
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
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
