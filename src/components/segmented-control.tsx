import { useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FieldLabel } from '@/components/field-label';
import { OnlineIcon, OnlineLegend, onlineMarkProps } from '@/components/online-mark';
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
  /** Ganha o ícone de versão online, explicado pela `onlineLegend` do grupo. */
  online?: boolean;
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
  /** O que o ícone das opções `online` quer dizer. Só aparece quando há alguma marcada. */
  onlineLegend?: string;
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
  onlineLegend,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const legendId = useId();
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
          const name = option.accessibilityLabel ?? option.label;
          const { disabledReason } = option;
          const online = !!onlineLegend && !!option.online;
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
              {...(online && onlineMarkProps(legendId, onlineLegend))}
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
              <View style={styles.name}>
                <ThemedText type="smallBold" style={[styles.label, { color }]}>
                  {option.label}
                </ThemedText>
                {online && (
                  <OnlineIcon
                    size={16}
                    color={selected || disabledReason ? color : theme.onAccentSoft}
                  />
                )}
              </View>
              {disabledReason && (
                <ThemedText type="small" themeColor="textSecondary" style={styles.reason}>
                  {disabledReason}
                </ThemedText>
              )}
            </Pressable>
          );
        })}
      </View>
      {onlineLegend && options.some((option) => option.online) && (
        <OnlineLegend id={legendId} text={onlineLegend} />
      )}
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
  wrap: {
    flexWrap: 'wrap',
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
  },
  // Duas colunas; o gap entre elas fica dentro dos 4% que sobram.
  half: {
    flexGrow: 1,
    flexBasis: '46%',
  },
  markedOption: { flexDirection: 'row', gap: Spacing.one },
  name: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    maxWidth: '100%',
  },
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
