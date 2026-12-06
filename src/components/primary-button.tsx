import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Nome de um ícone do conjunto Material Community Icons. */
export type ButtonIconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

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
  /**
   * Ícone desenhado à esquerda do texto (RNF-06): botões da tela inicial, do
   * menu da sessão e da partida têm ícone; o texto continua sempre visível.
   */
  icon?: ButtonIconName;
};

/** Botão grande, pensado para uso em mesa (RNF-06). */
export function PrimaryButton({
  label,
  variant = 'primary',
  size = 'large',
  icon,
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
      <View style={[styles.row, size === 'medium' && styles.rowMedium]}>
        {icon && (
          <MaterialCommunityIcons
            name={icon}
            size={size === 'medium' ? 24 : 30}
            color={colors.fg}
            // Decorativo: o nome do botão continua sendo só o texto.
            aria-hidden
            importantForAccessibility="no-hide-descendants"
          />
        )}
        <ThemedText
          type="subtitle"
          style={[
            styles.label,
            size === 'medium' && styles.labelMedium,
            icon && styles.labelWithIcon,
            { color: colors.fg },
          ]}>
          {label}
        </ThemedText>
      </View>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  rowMedium: {
    gap: Spacing.two,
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
  labelWithIcon: {
    flexShrink: 1,
  },
  labelMedium: {
    fontSize: 18,
    lineHeight: 24,
  },
});
