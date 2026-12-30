import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import type { Profile } from '@/domain/profiles';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  profiles: readonly Profile[];
  onAdd: (name: string) => void;
};

/** Quem já jogou em outras sessões, para adicionar com um toque (RF-18.3). */
export function ProfileSuggestions({ profiles, onAdd }: Props) {
  const theme = useTheme();
  if (profiles.length === 0) return null;
  return (
    <View style={styles.container}>
      <ThemedText type="small" themeColor="textSecondary">
        Quem já jogou: toque para adicionar
      </ThemedText>
      <View style={styles.chips}>
        {profiles.map((profile) => (
          <Pressable
            key={profile.id}
            accessibilityRole="button"
            accessibilityLabel={`Adicionar ${profile.name}`}
            onPress={() => onAdd(profile.name)}
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: theme.backgroundSelected },
              pressed && styles.pressed,
            ]}>
            <MaterialCommunityIcons name="plus" size={20} color={theme.textSecondary} />
            <ThemedText style={styles.name}>{profile.name}</ThemedText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.pill,
  },
  name: {
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.6,
  },
});
