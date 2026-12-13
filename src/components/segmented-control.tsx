import { Pressable, StyleSheet, View } from 'react-native';

import { FieldLabel } from '@/components/field-label';
import { PlayerColorMark } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SegmentOption<T extends string | number> = {
  value: T;
  label: string;
  markerColor?: string;
  /** Rótulo lido por leitores de tela, se diferente do visível. */
  accessibilityLabel?: string;
  /** Frase curta mostrada embaixo do grupo quando esta opção está marcada. */
  description?: string;
};

type SegmentedControlProps<T extends string | number> = {
  options: readonly SegmentOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** Nome do grupo, mostrado acima do trilho (separa grupos vizinhos). */
  label?: string;
  /** Quebra em duas colunas quando há muitas opções ou rótulos longos. */
  wrap?: boolean;
};

/**
 * Grupo de opções exclusivas (botões de rádio). As opções ficam presas num trilho
 * e a marcada é azul, para não parecerem botões de ação soltos (RNF-06).
 */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  accessibilityLabel,
  label,
  wrap = false,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const description = options.find((option) => option.value === value)?.description;
  return (
    <View style={styles.container}>
      {label && <FieldLabel>{label}</FieldLabel>}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        style={[styles.track, wrap && styles.wrap, { backgroundColor: theme.backgroundSelected }]}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={option.accessibilityLabel ?? option.label}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                styles.option,
                option.markerColor && styles.markedOption,
                wrap ? styles.half : styles.grow,
                selected && { backgroundColor: theme.accent },
                pressed && styles.pressed,
              ]}>
              {option.markerColor && (
                <PlayerColorMark
                  dot
                  color={option.markerColor}
                  outline={selected ? theme.onAccent : undefined}
                />
              )}
              <ThemedText
                type="smallBold"
                style={[styles.label, { color: selected ? theme.onAccent : theme.text }]}>
                {option.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
      {description && (
        <ThemedText type="small" themeColor="textSecondary">
          {description}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  track: {
    flexDirection: 'row',
    gap: Spacing.one,
    padding: Spacing.one,
    borderRadius: 12,
  },
  wrap: {
    flexWrap: 'wrap',
  },
  option: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.two,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: {
    flex: 1,
  },
  // Duas colunas; o gap entre elas fica dentro dos 4% que sobram.
  half: {
    flexGrow: 1,
    flexBasis: '46%',
  },
  markedOption: { flexDirection: 'row', gap: Spacing.one },
  label: {
    fontSize: 16,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
});
