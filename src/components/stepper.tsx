import { StyleSheet, View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

type StepperProps = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Usado nos rótulos de acessibilidade, ex.: "número de times". */
  label: string;
  /** Passo de cada toque (padrão 1). */
  step?: number;
  /** Texto exibido para o valor (padrão: o número). */
  format?: (value: number) => string;
};

/** Controle numérico com botões − e +. */
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  step = 1,
  format = String,
}: StepperProps) {
  return (
    <View style={styles.row}>
      <IconButton
        icon="−"
        accessibilityLabel={`Diminuir ${label}`}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - step))}
      />
      <ThemedText
        type="subtitle"
        style={styles.value}
        accessibilityLabel={`${label}: ${format(value)}`}
        accessibilityLiveRegion="polite">
        {format(value)}
      </ThemedText>
      <IconButton
        icon="+"
        accessibilityLabel={`Aumentar ${label}`}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + step))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  value: {
    minWidth: 48,
    textAlign: 'center',
    fontSize: 28,
    lineHeight: 34,
  },
});
