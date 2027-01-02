import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type IconButtonProps = {
  /** Símbolo ou valor curto exibido (ex.: "↑", "+100") ou um desenho, que recebe a cor do botão. */
  icon: string | ((color: string) => ReactNode);
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'default' | 'danger';
};

/** Botão redondo de 44pt, tamanho mínimo de toque recomendado. */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  disabled,
  tone = 'default',
}: IconButtonProps) {
  const theme = useTheme();
  const wide = typeof icon === 'string' && icon.length > 2;
  const color = tone === 'danger' ? theme.onDangerSoft : theme.onAccentSoft;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        wide && styles.wide,
        // Botão sempre tem cor (RNF-06): azul claro, ou vermelho claro para remover.
        { backgroundColor: tone === 'danger' ? theme.dangerSoft : theme.accentSoft },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      {typeof icon === 'string' ? (
        <ThemedText style={[styles.icon, wide && styles.wideText, { color }]}>{icon}</ThemedText>
      ) : (
        icon(color)
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: Radius.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wide: {
    width: 'auto',
    minWidth: 44,
    paddingHorizontal: Spacing.one,
  },
  icon: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: 600,
  },
  wideText: {
    fontSize: 16,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.3,
  },
});
