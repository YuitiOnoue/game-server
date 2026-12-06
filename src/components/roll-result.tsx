import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatRoll, numericFace, summarizeGroup, type RollGroup } from '@/domain/dice';
import { useTheme } from '@/hooks/use-theme';

type RollResultProps = {
  groups: readonly RollGroup[];
  total: number | null;
};

/**
 * Resultado de uma jogada: cada valor individualmente e a soma (RF-06.10). Com mais de um
 * valor do mesmo tipo, mostra a soma do tipo (ou a contagem das faces, na moeda e nos dados
 * de texto) e circula o maior valor em verde e o menor em vermelho.
 */
export function RollResult({ groups, total }: RollResultProps) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      {total !== null && (
        <View
          style={[styles.total, { backgroundColor: theme.accent }]}
          accessible
          accessibilityLabel={`Soma: ${total}`}>
          <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
            Soma
          </ThemedText>
          <ThemedText style={[styles.totalValue, { color: theme.onAccent }]}>{total}</ThemedText>
        </View>
      )}
      {groups.map((group, index) => {
        const summary = summarizeGroup(group);
        const summaryText = summary
          ? summary.counts
            ? summary.counts.map((c) => `${c.face}: ${c.count}`).join(' · ')
            : summary.sum !== null
              ? `Soma do ${group.label}: ${summary.sum}`
              : null
          : null;
        return (
          <View
            key={index}
            style={[styles.group, { backgroundColor: theme.backgroundElement }]}
            accessible
            accessibilityLabel={formatRoll([group])}>
            <ThemedText type="smallBold">
              {group.values.length > 1 ? `${group.values.length}× ${group.label}` : group.label}
            </ThemedText>
            <View style={styles.values}>
              {group.values.map((value, i) => {
                const n = numericFace(value);
                const highest = n !== null && n === summary?.highest;
                const lowest = n !== null && n === summary?.lowest;
                const borderColor = highest ? theme.success : lowest ? theme.danger : 'transparent';
                return (
                  <View
                    key={i}
                    style={[
                      styles.value,
                      { backgroundColor: theme.backgroundSelected, borderColor },
                    ]}
                    aria-label={
                      highest
                        ? `Maior valor: ${value}`
                        : lowest
                          ? `Menor valor: ${value}`
                          : undefined
                    }>
                    <ThemedText style={styles.valueText}>{value}</ThemedText>
                  </View>
                );
              })}
            </View>
            {summaryText && (
              <ThemedText type="smallBold" themeColor="textSecondary">
                {summaryText}
              </ThemedText>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  total: {
    alignItems: 'center',
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  totalValue: {
    fontSize: 56,
    lineHeight: 64,
    fontWeight: 700,
  },
  group: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  values: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  value: {
    minWidth: 56,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 12,
    borderWidth: 4,
    alignItems: 'center',
  },
  valueText: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: 700,
  },
});
