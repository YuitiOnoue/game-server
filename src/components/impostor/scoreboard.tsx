import { StyleSheet, View } from 'react-native';

import { InlinePlayerName } from '@/components/player-color-mark';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { ImpostorStanding } from '@/domain/impostor';
import { useTheme } from '@/hooks/use-theme';

/** Pontos do Impostor acumulados na sessão (IMP-07.2). Não mostra nada sem pontos. */
export function ImpostorScoreboard({
  standings,
  colors,
  title = 'Pontos no Impostor',
}: {
  colors: PlayerColorMap;
  standings: readonly ImpostorStanding[];
  title?: string;
}) {
  const theme = useTheme();
  if (standings.length === 0) return null;
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {standings.map((s) => {
        const text = `${s.points} ${s.points === 1 ? 'ponto' : 'pontos'}`;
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
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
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
