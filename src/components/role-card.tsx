import { StyleSheet, View } from 'react-native';

import { PlayerColorMark } from '@/components/player-color-mark';
import { SecretCard, SecretText } from '@/components/secret-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** A função de um jogador (RF-07.3), no celular do host ou no do convidado: segurar mostra. */
export function RoleCard({
  role,
  visible,
  onChange,
  alreadySeen,
}: {
  role: string;
  visible: boolean;
  onChange: (visible: boolean) => void;
  alreadySeen?: boolean;
}) {
  return (
    <SecretCard
      visible={visible}
      onChange={onChange}
      prompt="Segure para ver a sua função"
      note="Ela some quando você solta. Só você olha."
      visibleLabel={`Sua função: ${role}`}
      alreadySeen={alreadySeen}>
      <ThemedText themeColor="textSecondary">Sua função é</ThemedText>
      <SecretText>{role}</SecretText>
    </SecretCard>
  );
}

/** Um jogador e a função dele, na lista do fim do jogo (RF-07.6). */
export function RoleRow({ name, role, color }: { name: string; role: string; color?: string }) {
  const theme = useTheme();
  return (
    <View
      style={[styles.row, { borderBottomColor: theme.border }]}
      accessibilityLabel={`${name}: ${role}`}>
      <PlayerColorMark color={color} />
      <ThemedText style={styles.name}>{name}</ThemedText>
      <ThemedText type="smallBold" style={styles.role}>
        {role}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: { flexShrink: 1 },
  role: { flex: 1, textAlign: 'right' },
});
