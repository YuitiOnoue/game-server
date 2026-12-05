import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type PrimaryButtonProps = Omit<PressableProps, 'children'> & {
  label: string;
  /**
   * Todo botão tem cor, para não se confundir com texto ou aviso (RNF-06):
   * `primary` azul cheio, `secondary` azul claro, `danger` vermelho claro para
   * ações que encerram ou apagam algo.
   */
  variant?: 'primary' | 'secondary' | 'danger';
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
  const colors = {
    primary: { bg: theme.accent, fg: theme.onAccent },
    secondary: { bg: theme.accentSoft, fg: theme.onAccentSoft },
    danger: { bg: theme.dangerSoft, fg: theme.onDangerSoft },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      style={(state) => [
        styles.button,
        size === 'medium' && styles.buttonMedium,
        { backgroundColor: colors.bg },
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
          { color: colors.fg },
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
