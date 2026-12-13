import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

/** A cor acompanha o nome como pista visual (RF-01.15). */
export function PlayerColorMark({
  color,
  dot = false,
  outline,
}: {
  color: string;
  dot?: boolean;
  outline?: string;
}) {
  return (
    <View
      aria-hidden
      testID="player-color-mark"
      style={[
        dot ? styles.dot : styles.bar,
        { backgroundColor: color },
        outline && { borderColor: outline, borderWidth: 1 },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  bar: { width: Spacing.one, height: 20, borderRadius: Spacing.half },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
