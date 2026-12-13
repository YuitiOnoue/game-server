import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A cor acompanha o nome como pista visual (RF-01.15). */
export function PlayerColorMark({
  color,
  dot = false,
  outline,
}: {
  color?: string;
  dot?: boolean;
  outline?: string;
}) {
  const theme = useTheme();
  return (
    <View
      aria-hidden
      testID="player-color-mark"
      style={[
        dot ? styles.dot : styles.bar,
        { backgroundColor: color ?? theme.textSecondary },
        outline && { borderColor: outline, borderWidth: 1 },
      ]}
    />
  );
}

/** Para frases, títulos e resultados em que o nome aparece dentro do texto. */
export function InlinePlayerName({ name, color }: { name: string; color?: string }) {
  const theme = useTheme();
  return (
    <>
      <ThemedText
        aria-hidden
        testID="inline-player-color-mark"
        style={{ color: color ?? theme.textSecondary }}>
        ●{'\u00a0'}
      </ThemedText>
      {name}
    </>
  );
}

export function InlinePlayerNames({
  names,
  separator = ', ',
  lastSeparator = separator,
}: {
  names: readonly { name: string; color?: string }[];
  separator?: string;
  lastSeparator?: string;
}) {
  return names.map(({ name, color }, i) => (
    <Fragment key={i}>
      {i > 0 && (i === names.length - 1 ? lastSeparator : separator)}
      <InlinePlayerName name={name} color={color} />
    </Fragment>
  ));
}

const styles = StyleSheet.create({
  bar: { width: Spacing.one, height: 20, borderRadius: Spacing.half },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
