import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Ícone de quem também tem versão online. Decorativo: a legenda da tela diz o que ele significa. */
export function OnlineIcon({ size, color }: { size: number; color: string }) {
  return (
    <MaterialCommunityIcons
      name={ACTION_ICONS.salaOnline}
      size={size}
      color={color}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/** Legenda do ícone, uma por tela. */
export function OnlineLegend({ id, text }: { id: string; text: string }) {
  const theme = useTheme();
  return (
    <View style={styles.legend}>
      <OnlineIcon size={18} color={theme.onAccentSoft} />
      <ThemedText nativeID={id} type="small" themeColor="textSecondary" style={styles.text}>
        {text}
      </ThemedText>
    </View>
  );
}

/**
 * O leitor de tela lê a legenda depois do nome do item marcado: `accessibilityHint` no celular e
 * `aria-describedby` na web, onde o React Native Web não usa a dica.
 */
export function onlineMarkProps(id: string, text: string) {
  return { accessibilityHint: text, 'aria-describedby': id };
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  text: { flexShrink: 1 },
});
