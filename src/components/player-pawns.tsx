import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PlayerColors, Spacing } from '@/constants/theme';
import { pieceColors } from '@/hooks/use-player-colors';
import { PAWN_COLUMN_MAX_WIDTH } from '@/utils/pawn-names';

export const initialOf = (name: string) => [...name][0]?.toLocaleUpperCase('pt-BR') ?? '';

/** Peão: círculo na cor do jogador ou time (RF-01.15), com a inicial ou o número. Decorativo. */
export function PlayerPawn({
  symbol,
  slot,
  size = 56,
}: {
  symbol: string;
  slot?: number;
  size?: number;
}) {
  return (
    <View
      testID="player-pawn"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.pawn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: pieceColors(slot).bg,
        },
      ]}>
      <ThemedText
        maxFontSizeMultiplier={1.2}
        style={[styles.initial, { fontSize: size * 0.46, lineHeight: size * 0.58 }]}>
        {symbol}
      </ThemedText>
    </View>
  );
}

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
          <PlayerPawn symbol={initialOf(name)} slot={slot} />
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: PlayerColors.onFill,
    fontWeight: 600,
  },
  name: {
    maxWidth: '100%',
    lineHeight: 20,
    textAlign: 'center',
  },
});
