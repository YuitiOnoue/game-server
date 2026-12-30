import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type SessionCardProps = {
  name: string;
  /** Linha de detalhes, ex.: "2 jogadores · criada em 01/12/2026 14:45". */
  details: string;
  /** Selo de destaque, ex.: "Atual". */
  badge?: string;
  onPress: () => void;
};

/** Item das listas de sessões abertas (RF-01.11) e arquivadas (RF-01.5). */
export function SessionCard({ name, details, badge, onPress }: SessionCardProps) {
  const theme = useTheme();
  const active = !!badge;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}${badge ? `, ${badge}` : ''}. ${details}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: active ? theme.accent : 'transparent',
        },
        pressed && styles.pressed,
      ]}>
      <View style={styles.header}>
        <ThemedText type="smallBold" style={styles.name} numberOfLines={1}>
          {name}
        </ThemedText>
        {badge && (
          <View style={[styles.badge, { backgroundColor: theme.accent }]}>
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              {badge}
            </ThemedText>
          </View>
        )}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {details}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 72,
    padding: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 2,
    gap: Spacing.one,
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  name: {
    flex: 1,
    fontSize: 18,
    lineHeight: 24,
  },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.75,
  },
});
