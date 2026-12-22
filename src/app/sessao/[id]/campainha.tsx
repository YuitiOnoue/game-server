import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useReducer } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS, UTILITY_ICONS } from '@/constants/icons';
import { PlayerColors, Spacing } from '@/constants/theme';
import { buzzerWinner } from '@/domain/buzzer';
import { useTimerAlert } from '@/hooks/use-timer-alert';

/** Campainha local para duas pessoas (RF-17). */
export default function BuzzerScreen() {
  const [winner, dispatch] = useReducer(buzzerWinner, null);
  const { width, height } = useWindowDimensions();
  const ring = useTimerAlert({ sound: true, vibrate: true });

  useEffect(() => {
    if (winner !== null) ring();
  }, [winner, ring]);

  return (
    <ThemedView style={styles.screen}>
      <View style={[styles.pads, width > height && styles.landscape]}>
        {([1, 2] as const).map((side) => {
          const won = winner === side;
          const lost = winner !== null && !won;
          const label = 'Jogador ' + side;
          return (
            <Pressable
              key={side}
              accessibilityRole="button"
              accessibilityLabel={label}
              disabled={winner !== null}
              onPressIn={() => dispatch(side)}
              onPress={() => dispatch(side)}
              style={[
                styles.pad,
                { backgroundColor: lost ? PlayerColors.neutralFill : PlayerColors.fill[side - 1] },
              ]}>
              <MaterialCommunityIcons
                name={won ? ACTION_ICONS.vitoria : UTILITY_ICONS.campainha}
                size={44}
                color="white"
              />
              <Text style={styles.label}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <ScreenFooter>
        <ThemedText accessibilityLiveRegion="polite" style={styles.status}>
          {winner === null ? 'Quem tocar primeiro vence!' : 'Jogador ' + winner + ' venceu!'}
        </ThemedText>
        <PrimaryButton
          label="Nova rodada"
          icon={ACTION_ICONS.repetir}
          disabled={winner === null}
          onPress={() => dispatch('reset')}
        />
      </ScreenFooter>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pads: { flex: 1, padding: Spacing.two, gap: Spacing.two },
  landscape: { flexDirection: 'row' },
  pad: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    gap: Spacing.one,
    ...(Platform.OS === 'web' && { touchAction: 'none' as const }),
  },
  label: {
    fontSize: 26,
    fontWeight: '700',
    color: 'white',
    textAlign: 'center',
    userSelect: 'none',
  },
  status: { textAlign: 'center', fontWeight: '600' },
});
