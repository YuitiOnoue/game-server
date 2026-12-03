import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Lista compacta de nomes de jogadores. */
export function PlayerChips({ names }: { names: readonly string[] }) {
  const theme = useTheme();
  return (
    <View style={styles.chips}>
      {names.map((name) => (
        <View key={name} style={[styles.chip, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText>{name}</ThemedText>
        </View>
      ))}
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
    borderRadius: 999,
  },
});
