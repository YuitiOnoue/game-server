import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatDateTime, formatPlayerCount } from '@/domain/session';
import { useTheme } from '@/hooks/use-theme';

type SessionCardProps = {
  name: string;
  createdAt: Date;
  playerCount: number;
  active: boolean;
  onPress: () => void;
};

/** Item da lista de sessões abertas (RF-01.11). */
export function SessionCard({ name, createdAt, playerCount, active, onPress }: SessionCardProps) {
  const theme = useTheme();
  const details = `${formatPlayerCount(playerCount)} · criada em ${formatDateTime(createdAt)}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}${active ? ', sessão atual' : ''}. ${details}`}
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
        {active && (
          <View style={[styles.badge, { backgroundColor: theme.accent }]}>
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              Atual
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
    borderRadius: Spacing.three,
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
    borderRadius: 999,
  },
  pressed: {
    opacity: 0.75,
  },
});
