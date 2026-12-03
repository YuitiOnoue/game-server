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
};

/** Controle numérico com botões − e +. */
export function Stepper({ value, min, max, onChange, label }: StepperProps) {
  return (
    <View style={styles.row}>
      <IconButton
        icon="−"
        accessibilityLabel={`Diminuir ${label}`}
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
      />
      <ThemedText
        type="subtitle"
        style={styles.value}
        accessibilityLabel={`${label}: ${value}`}
        accessibilityLiveRegion="polite">
        {value}
      </ThemedText>
      <IconButton
        icon="+"
        accessibilityLabel={`Aumentar ${label}`}
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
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
