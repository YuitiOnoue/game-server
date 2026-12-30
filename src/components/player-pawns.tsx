import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PlayerColors, Spacing } from '@/constants/theme';
import { PAWN_COLUMN_MAX_WIDTH } from '@/utils/pawn-names';

/** Jogadores em peões: um círculo na cor de cada um (RF-01.15), com a inicial, e o nome embaixo. */
export function PlayerPawns({
  players,
  nameSizes,
}: {
  players: readonly { id: number; name: string; slot?: number }[];
  /** Tamanho da letra de cada nome, de `pawnNameSizes`. */
  nameSizes: readonly number[];
}) {
  return (
    <View
      accessibilityRole="list"
      accessibilityLabel={`Jogadores (${players.length})`}
      style={styles.row}>
      {players.map(({ id, name, slot }, index) => (
        <View key={id} role="listitem" style={styles.player}>
          <View
            testID="player-pawn"
            aria-hidden
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.pawn,
              {
                backgroundColor:
                  slot === undefined
                    ? PlayerColors.neutralFill
                    : PlayerColors.fill[slot % PlayerColors.fill.length],
              },
            ]}>
            <ThemedText maxFontSizeMultiplier={1.2} style={styles.initial}>
              {[...name][0]?.toLocaleUpperCase('pt-BR')}
            </ThemedText>
          </View>
          <ThemedText
            type="small"
            numberOfLines={2}
            style={[styles.name, { fontSize: nameSizes[index] }]}>
            {name}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: Spacing.three,
  },
  // Quatro por linha.
  player: {
    width: '25%',
    maxWidth: PAWN_COLUMN_MAX_WIDTH,
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.half,
  },
  pawn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: '#ffffff',
    fontSize: 26,
    lineHeight: 32,
    fontWeight: 600,
  },
  name: {
    maxWidth: '100%',
    lineHeight: 20,
    textAlign: 'center',
  },
});
