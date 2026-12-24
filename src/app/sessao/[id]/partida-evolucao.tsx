import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { MAX_SERIES, ScoreChart, type ChartSeries } from '@/components/score-chart';
import { InlinePlayerName } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { matchByIdQuery } from '@/db/matches-repository';
import { matches, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { competitorLabel } from '@/domain/match';
import { matchPlacement } from '@/domain/placement';
import { scoreTimeline } from '@/domain/timeline';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useScoreColors } from '@/hooks/use-score-colors';
import { useTheme } from '@/hooks/use-theme';

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** Evolução do placar rodada a rodada: gráfico e tabela (RF-05.10). */
export default function MatchTimelineScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { id, matchId: rawMatchId } = useLocalSearchParams<{ id: string; matchId: string }>();
  const sessionId = Number(id);
  const matchId = Number(rawMatchId);

  const row = useDbQuery(() => matchByIdQuery(db, matchId).get() ?? null, [matches], matchId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const state = row?.state ?? null;
  const playerColors = usePlayerColors(sessionId);
  const colors = useScoreColors(playerColors, state?.score.competitors);
  if (!state) return <NotFound message="Partida não encontrada." />;

  const names: Record<number, string> = { ...state.departed };
  for (const p of players) names[p.id] = p.name;

  const timeline = scoreTimeline(state.score, state.status === 'finished');
  // Tabela na ordem da colocação; o gráfico mostra no máximo os 8 primeiros.
  const ranked = matchPlacement(state).map((p) => p.key);
  const top = new Set(ranked.slice(0, MAX_SERIES));
  const series: ChartSeries[] = state.score.competitors
    .filter((key) => top.has(key))
    .map((key) => ({ key, name: competitorLabel(key, names), color: colors[key] }));
  const noRounds = timeline.rounds.length === 1 && state.score.rounds.length === 1;

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Total acumulado por rodada</ThemedText>
          <ScoreChart timeline={timeline} series={series} />
          {ranked.length > MAX_SERIES && (
            <ThemedText type="small" themeColor="textSecondary">
              O gráfico mostra os {MAX_SERIES} primeiros colocados. A tabela mostra todos.
            </ThemedText>
          )}
        </View>
        {noRounds && (
          <Notice
            text={
              state.proibida // PRO-04.4: a rodada fecha sozinha.
                ? 'A evolução é por rodada. Ela aparece quando todos os times jogarem a primeira.'
                : state.top5 // TOP-03.5: cada vez é uma rodada.
                  ? 'A evolução é por rodada. Ela aparece depois da primeira vez.'
                  : 'A evolução é por rodada. Toque em "Fechar rodada" na partida a cada rodada para ver o placar evoluir.'
            }
          />
        )}

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">Pontos por rodada</ThemedText>
          <ScrollView horizontal>
            <View>
              <View style={[styles.tableRow, { borderColor: theme.border }]}>
                <ThemedText type="smallBold" style={styles.roundCell}>
                  Rodada
                </ThemedText>
                {ranked.map((key) => (
                  <ThemedText key={key} type="smallBold" style={styles.cell} numberOfLines={1}>
                    <InlinePlayerName name={competitorLabel(key, names)} color={colors[key]} />
                  </ThemedText>
                ))}
              </View>
              {timeline.rounds.map((round) => (
                <View
                  key={round.number}
                  style={[styles.tableRow, { borderColor: theme.border }]}
                  accessible
                  accessibilityLabel={`Rodada ${round.number}: ${ranked
                    .map(
                      (key) =>
                        `${competitorLabel(key, names)} ${signed(round.points[key])}, total ${round.totals[key]}`,
                    )
                    .join('; ')}`}>
                  <ThemedText style={styles.roundCell}>
                    {round.number}
                    {round.inProgress ? ' (atual)' : ''}
                  </ThemedText>
                  {ranked.map((key) => (
                    <View key={key} style={styles.cell}>
                      <ThemedText type="smallBold">{round.totals[key]}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {signed(round.points[key])}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
          <ThemedText type="small" themeColor="textSecondary">
            Em cada célula: total acumulado e, embaixo, os pontos da rodada.
          </ThemedText>
        </View>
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
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.one,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  roundCell: {
    width: 84,
  },
  cell: {
    width: 84,
  },
});
