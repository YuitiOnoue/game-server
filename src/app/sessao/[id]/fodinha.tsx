import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { HeaderIconButton } from '@/components/header-icon-button';
import { NotFound } from '@/components/not-found';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  adjustFodinhaValue,
  closeFodinhaRound,
  endFodinha,
  fodinhaGameQuery,
  undoFodinha,
} from '@/db/fodinha-repository';
import { fodinhaGames, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { MAX_COUNTER_VALUE, MIN_COUNTER_VALUE } from '@/domain/counters';
import { betSum, fodinhaRows, MAX_FODINHA_BET, type FodinhaField } from '@/domain/fodinha';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { PlayerColorMark } from '@/components/player-color-mark';
import { useTheme } from '@/hooks/use-theme';

/** Fodinha: vidas e apostas de cada jogador, marcadas pelo mestre (FOD-02 a FOD-06). */
export default function FodinhaScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const game = useDbQuery(
    () => fodinhaGameQuery(db, sessionId).get() ?? null,
    [fodinhaGames],
    sessionId,
  );
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );

  if (!game) return <NotFound message="Nenhuma Fodinha em andamento." title="Fodinha" />;

  const rows = fodinhaRows(game.state, players);
  const sum = betSum(game.state, players);
  const adjust = (playerId: number, field: FodinhaField, delta: number) =>
    adjustFodinhaValue(db, sessionId, playerId, field, delta);

  const end = () => {
    setConfirmEnd(false);
    endFodinha(db, sessionId);
    router.back();
  };
  const endStopped = () => {
    setConfirmEnd(false);
    endFodinha(db, sessionId, { stopped: true });
    router.back();
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Fodinha',
          // Rodadas como ícone no topo (FOD-05).
          headerRight: () => (
            <HeaderIconButton
              icon="table"
              accessibilityLabel="Rodadas"
              onPress={() =>
                router.push({
                  pathname: '/sessao/[id]/fodinha-rodadas',
                  params: { id: String(sessionId) },
                })
              }
            />
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {/* FOD-02.4: rodada atual e soma das apostas, só como informação. */}
        <View style={[styles.summary, { backgroundColor: theme.backgroundElement }]}>
          <View style={styles.summaryItem}>
            <ThemedText type="small" themeColor="textSecondary">
              Rodada
            </ThemedText>
            <ThemedText type="subtitle" accessibilityLabel={`Rodada ${game.state.round}`}>
              {game.state.round}
            </ThemedText>
          </View>
          <View style={styles.summaryItem}>
            <ThemedText type="small" themeColor="textSecondary">
              Soma das apostas
            </ThemedText>
            <ThemedText
              type="subtitle"
              accessibilityLabel={`Soma das apostas: ${sum}`}
              accessibilityLiveRegion="polite">
              {sum}
            </ThemedText>
          </View>
        </View>

        {rows.map((row) => (
          <View
            key={row.playerId}
            style={[styles.card, { backgroundColor: theme.backgroundElement }]}
            accessibilityLabel={`Fodinha de ${row.name}`}>
            <View style={styles.playerHeader}>
              <PlayerColorMark color={colors[row.playerId]} />
              <ThemedText type="smallBold" numberOfLines={1} style={styles.name}>
                {row.name}
              </ThemedText>
            </View>
            <View style={styles.counters}>
              <View style={styles.counter}>
                <ThemedText type="small" themeColor="textSecondary">
                  Vidas
                </ThemedText>
                <Stepper
                  value={row.lives}
                  min={MIN_COUNTER_VALUE}
                  max={MAX_COUNTER_VALUE}
                  label={`vidas de ${row.name}`}
                  compact
                  onChange={(value) => adjust(row.playerId, 'lives', value - row.lives)}
                />
              </View>
              <View style={styles.counter}>
                <ThemedText type="small" themeColor="textSecondary">
                  Aposta
                </ThemedText>
                <Stepper
                  value={row.bet}
                  min={0}
                  max={MAX_FODINHA_BET}
                  label={`aposta de ${row.name}`}
                  compact
                  onChange={(value) => adjust(row.playerId, 'bet', value - row.bet)}
                />
              </View>
            </View>
          </View>
        ))}
      </ScrollView>

      <ScreenFooter>
        <View style={styles.footerRow}>
          <PrimaryButton
            label="Desfazer"
            variant="secondary"
            size="medium"
            icon={ACTION_ICONS.desfazer}
            style={styles.flex}
            disabled={!game.previous}
            onPress={() => undoFodinha(db, sessionId)}
          />
          <PrimaryButton
            label="Encerrar Fodinha"
            variant="danger"
            size="medium"
            icon="stop-circle-outline"
            style={styles.flex}
            onPress={() => setConfirmEnd(true)}
          />
        </View>
        <PrimaryButton
          label="Fechar rodada"
          icon="check-circle-outline"
          onPress={() => closeFodinhaRound(db, sessionId)}
        />
      </ScreenFooter>

      <ConfirmDialog
        visible={confirmEnd}
        title="Encerrar a Fodinha?"
        confirmLabel="Encerrar"
        tone="danger"
        onConfirm={end}
        secondaryAction={{
          // RF-05.11: fica no histórico sem vencedor.
          label: 'Encerrar sem vencedor',
          icon: ACTION_ICONS.semVencedor,
          onPress: endStopped,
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
    ...ScreenContent,
    gap: Spacing.three,
  },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  summaryItem: {
    alignItems: 'center',
  },
  card: {
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  playerHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: {
    flexShrink: 1,
    paddingHorizontal: Spacing.two,
  },
  counters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    rowGap: Spacing.two,
    columnGap: Spacing.two,
  },
  counter: {
    gap: Spacing.one,
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});
