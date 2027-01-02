import { Pressable, StyleSheet, View } from 'react-native';

import { FieldLabel } from '@/components/field-label';
import { PlayerColorMark } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SegmentOption<T extends string | number> = {
  value: T;
  label: string;
  markerColor?: string;
  /** Rótulo lido por leitores de tela, se diferente do visível. */
  accessibilityLabel?: string;
  /** Frase curta mostrada embaixo do grupo quando esta opção está marcada. */
  description?: string;
  /** Por que a opção não pode ser escolhida agora: fica desabilitada, com o motivo embaixo. */
  disabledReason?: string;
};

type SegmentedControlProps<T extends string | number> = {
  options: readonly SegmentOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** Nome do grupo, mostrado acima do trilho (separa grupos vizinhos). */
  label?: string;
  /** Quebra em colunas quando há muitas opções ou rótulos longos. */
  wrap?: boolean;
  /** Colunas com `wrap` (padrão 2). */
  columns?: 2 | 3;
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
  columns = 2,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const description = options.find((option) => option.value === value)?.description;
  return (
    <View style={styles.container}>
      {label && <FieldLabel>{label}</FieldLabel>}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        style={wrap ? styles.wrap : [styles.track, { backgroundColor: theme.backgroundSelected }]}>
        {options.map((option) => {
          const selected = option.value === value;
          const name = option.accessibilityLabel ?? option.label;
          const { disabledReason } = option;
          const color = selected
            ? theme.onAccent
            : disabledReason
              ? theme.textSecondary
              : theme.text;
          return (
            <Pressable
              key={String(option.value)}
              accessibilityRole="radio"
              aria-checked={selected}
              accessibilityLabel={disabledReason ? `${name}. ${disabledReason}` : name}
              accessibilityState={{ checked: selected, disabled: !!disabledReason }}
              disabled={!!disabledReason}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                styles.option,
                option.markerColor && styles.markedOption,
                wrap
                  ? [
                      columns === 3 ? styles.third : styles.half,
                      { backgroundColor: theme.backgroundSelected },
                    ]
                  : styles.grow,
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
              <ThemedText type="smallBold" style={[styles.label, { color }]}>
                {option.label}
              </ThemedText>
              {disabledReason && (
                <ThemedText type="small" themeColor="textSecondary" style={styles.reason}>
                  {disabledReason}
                </ThemedText>
              )}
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
    borderRadius: Radius.field,
  },
  // Muitas opções: cada uma tem o próprio fundo, sem uma caixa em volta de todas.
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  option: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.field - 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: {
    flex: 1,
    // Seis opções curtas cabem numa linha só no celular comum (RF-12.3).
    minWidth: 40,
    paddingHorizontal: Spacing.one,
  },
  // Duas colunas; o gap entre elas fica dentro dos 4% que sobram.
  half: {
    flexGrow: 1,
    flexBasis: '46%',
  },
  third: {
    flexGrow: 1,
    flexBasis: '30%',
  },
  markedOption: { flexDirection: 'row', gap: Spacing.one },
  label: {
    flexShrink: 1,
    fontSize: 16,
    textAlign: 'center',
  },
  reason: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingBottom: Spacing.one,
  },
  pressed: {
    opacity: 0.75,
  },
});
