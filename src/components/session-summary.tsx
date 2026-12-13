import { StyleSheet, View } from 'react-native';

import { InlinePlayerName } from '@/components/player-color-mark';
import { MarkedParticipantText } from '@/components/participant-text';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { SessionSummary } from '@/domain/summary';
import { useTheme } from '@/hooks/use-theme';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Resumo da sessão: resultado de cada partida e placar geral (RF-01.8). */
export function SessionSummaryView({
  summary,
  colors,
}: {
  summary: SessionSummary;
  colors: PlayerColorMap;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">Resumo da sessão</ThemedText>
      {summary.matches.length === 0 ? (
        <ThemedText themeColor="textSecondary">Nenhuma partida jogada.</ThemedText>
      ) : (
        <>
          {summary.matches.map((m) => (
            <View key={m.number}>
              <ThemedText
                themeColor={m.finished ? 'text' : 'textSecondary'}
                accessibilityLabel={`Partida ${m.number}: ${m.text}`}>
                Partida {m.number}:{' '}
                {m.textParts ? (
                  <MarkedParticipantText parts={m.textParts} colors={colors} />
                ) : (
                  m.text
                )}
              </ThemedText>
              {m.placement ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {m.placementParts ? (
                    <MarkedParticipantText parts={m.placementParts} colors={colors} />
                  ) : (
                    m.placement
                  )}
                </ThemedText>
              ) : null}
            </View>
          ))}
          {summary.standings.length > 0 && (
            <View style={styles.standings}>
              <ThemedText type="smallBold">Placar geral</ThemedText>
              {summary.standings.map((s) => {
                const text = [
                  s.wins > 0 ? plural(s.wins, 'vitória', 'vitórias') : null,
                  s.draws > 0 ? plural(s.draws, 'empate', 'empates') : null,
                ]
                  .filter(Boolean)
                  .join(', ');
                return (
                  <View
                    key={s.playerId}
                    style={styles.row}
                    accessible
                    accessibilityLabel={`${s.name}: ${text}`}>
                    <ThemedText style={styles.grow}>
                      <InlinePlayerName name={s.name} color={colors[s.playerId]} />
                    </ThemedText>
                    <ThemedText themeColor="textSecondary">{text}</ThemedText>
                  </View>
                );
              })}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  standings: {
    marginTop: Spacing.two,
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
});
