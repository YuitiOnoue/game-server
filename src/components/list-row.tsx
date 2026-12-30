import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ButtonIconName } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ListRowProps = {
  title: string;
  icon?: ButtonIconName;
  /** `plain` é a linha de navegação com divisórias da tela inicial (T1). */
  variant?: 'card' | 'plain';
  /** Linha em cinza abaixo do nome, ex.: "12 palavras". */
  detail?: string;
  /** Leitor de tela; padrão: nome e detalhe. */
  accessibilityLabel?: string;
  /** Aparece apagada e não abre nada; o motivo vai em `detail`. */
  disabled?: boolean;
  onPress: () => void;
};

/** Linha que abre outra tela (templates T1 e T6 do guia de interface, RNF-06). */
export function ListRow({
  title,
  icon,
  variant = 'card',
  detail,
  accessibilityLabel,
  disabled,
  onPress,
}: ListRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (detail ? `${title}. ${detail}` : title)}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        variant === 'plain'
          ? [styles.plain, { borderColor: theme.border, backgroundColor: theme.background }]
          : { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      {icon && <MaterialCommunityIcons name={icon} size={24} color={theme.text} aria-hidden />}
      <View style={styles.text}>
        <ThemedText type="smallBold" style={styles.title}>
          {title}
        </ThemedText>
        {detail ? (
          <ThemedText type="small" themeColor="textSecondary">
            {detail}
          </ThemedText>
        ) : null}
      </View>
      {!disabled && (
        <MaterialCommunityIcons name="chevron-right" size={28} color={theme.textSecondary} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
    borderRadius: Radius.card,
  },
  plain: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 0,
    gap: Spacing.three,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.5,
  },
});
