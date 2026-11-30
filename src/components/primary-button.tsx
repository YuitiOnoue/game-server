import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type PrimaryButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: 'primary' | 'secondary';
  /** `medium` para botões ao lado de campos de texto. */
  size?: 'large' | 'medium';
};

/** Botão grande, pensado para uso em mesa (RNF-06). */
export function PrimaryButton({
  label,
  variant = 'primary',
  size = 'large',
  disabled,
  style,
  ...rest
}: PrimaryButtonProps) {
  const theme = useTheme();
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        styles.button,
        size === 'medium' && styles.buttonMedium,
        { backgroundColor: isPrimary ? theme.accent : theme.backgroundElement },
        state.pressed && styles.pressed,
        disabled && styles.disabled,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      <ThemedText
        type="subtitle"
        style={[
          styles.label,
          size === 'medium' && styles.labelMedium,
          { color: isPrimary ? theme.onAccent : theme.text },
        ]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 64,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonMedium: {
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    paddingVertical: 0,
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    fontSize: 22,
    lineHeight: 28,
  },
  labelMedium: {
    fontSize: 18,
    lineHeight: 24,
  },
});
