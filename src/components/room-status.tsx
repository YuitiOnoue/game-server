import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Radius, Spacing } from '@/constants/theme';
import { situacao } from '@/domain/online/lobby';
import type { useSessionRoom } from '@/hooks/use-session-room';
import { useTheme } from '@/hooks/use-theme';

/** Situação da sala no topo da Partida online (RF-10.14): código e quantos já entraram. */
export function RoomStatus({
  room,
  playerIds,
}: {
  room: ReturnType<typeof useSessionRoom>;
  playerIds: readonly number[];
}) {
  const theme = useTheme();
  const guests = room ? playerIds.filter((id) => id !== room.hostId) : [];
  const connected = room
    ? guests.filter((id) => situacao(room.lobby, id) === 'conectado').length
    : 0;
  const color = room ? theme.onSuccessSoft : theme.onAccentSoft;
  return (
    <View
      style={[styles.strip, { backgroundColor: room ? theme.successSoft : theme.accentSoft }]}
      accessible>
      <MaterialCommunityIcons
        name={ACTION_ICONS.salaOnline}
        size={28}
        color={color}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      />
      <View style={styles.texts}>
        <ThemedText type="smallBold" style={{ color }}>
          {room ? `Sala ${room.codigo} aberta` : 'A sala está fechada'}
        </ThemedText>
        <ThemedText type="small" style={{ color }}>
          {!room
            ? 'Abra a sala para cada um entrar com o próprio celular.'
            : room.conexao !== 'conectada'
              ? 'Reconectando à sala…'
              : `${connected} de ${guests.length} ${guests.length === 1 ? 'convidado conectado' : 'convidados conectados'}`}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Radius.card,
  },
  texts: {
    flex: 1,
  },
});
