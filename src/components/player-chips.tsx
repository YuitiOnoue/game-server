import { StyleSheet, View } from 'react-native';

import { PlayerColorMark } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Lista compacta de nomes de jogadores. */
export function PlayerChips({
  names,
  colors,
}: {
  names: readonly string[];
  colors?: readonly (string | undefined)[];
}) {
  const theme = useTheme();
  return (
    <View style={styles.chips}>
      {names.map((name, index) => {
        const color = colors?.[index];
        return (
          <View
            key={name}
            style={[
              styles.chip,
              colors ? styles.markedChip : undefined,
              { backgroundColor: theme.backgroundSelected },
            ]}>
            {colors && <PlayerColorMark color={color} dot />}
            <ThemedText style={colors ? styles.name : undefined}>{name}</ThemedText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  markedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  name: { flexShrink: 1 },
});
