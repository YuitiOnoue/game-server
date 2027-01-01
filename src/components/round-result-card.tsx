import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { PlayerColorMark } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** RF-21.3: apresentação compartilhada da apuração; não calcula as regras do jogo. */
export function RoundResultCard({
  name,
  color,
  showMark = true,
  children,
}: {
  name: string;
  color?: string;
  showMark?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      testID="round-result-card"
      style={[styles.card, { backgroundColor: theme.backgroundSelected }]}>
      <View style={styles.header}>
        {showMark && <PlayerColorMark color={color} />}
        <ThemedText type="smallBold" style={styles.name}>
          {name}
        </ThemedText>
      </View>
      {children}
    </View>
  );
}

export function RoundResultControl({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.counter}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      {children}
    </View>
  );
}

/** Recebe valores já apurados pelo domínio de cada jogo. */
export function RoundPenalty({
  name,
  before,
  after,
  penalty,
}: {
  name: string;
  before: number;
  after: number;
  penalty: number;
}) {
  return (
    <ThemedText themeColor={penalty > 0 ? 'danger' : undefined}>
      Penalidade: {penalty > 0 ? '−' + penalty : '0'} · {name}: {before} → {after}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.card,
    gap: Spacing.two,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  name: { flexShrink: 1 },
  counter: { gap: Spacing.one, alignItems: 'center' },
});
