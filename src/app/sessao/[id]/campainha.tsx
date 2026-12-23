import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useReducer, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS, UTILITY_ICONS } from '@/constants/icons';
import { PlayerColors, Spacing } from '@/constants/theme';
import { getBuzzerAlert, setBuzzerAlert } from '@/db/settings-repository';
import { buzzerWinner, type Side } from '@/domain/buzzer';
import type { TimerAlert } from '@/domain/timer';
import { useTimerAlert } from '@/hooks/use-timer-alert';

/** Campainha local para duas pessoas (RF-17). */
export default function BuzzerScreen() {
  const db = useDatabase();
  const [alert, setAlert] = useState(() => getBuzzerAlert(db));
  const [winner, dispatch] = useReducer(buzzerWinner, null);
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const ring = useTimerAlert(alert);
  const rungFor = useRef<Side | null>(null);

  // Só uma vitória nova toca: mudar uma opção troca o `ring`, mas não toca nem vibra (RF-17.1).
  useEffect(() => {
    if (rungFor.current === winner) return;
    rungFor.current = winner;
    if (winner !== null) ring();
  }, [winner, ring]);

  const changeAlert = (option: keyof TimerAlert, on: boolean) => {
    setBuzzerAlert(db, option, on);
    setAlert((current) => ({ ...current, [option]: on }));
  };

  return (
    <ThemedView style={styles.screen}>
      <View style={[styles.pads, landscape && styles.landscape]}>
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
        {/* Deitado, a frase e as opções dividem a linha para sobrar altura para as áreas. */}
        <View style={[styles.info, landscape && styles.infoLandscape]}>
          <ThemedText accessibilityLiveRegion="polite" style={styles.status}>
            {winner === null ? 'Quem tocar primeiro vence!' : 'Jogador ' + winner + ' venceu!'}
          </ThemedText>
          <View style={styles.options}>
            <CheckboxRow
              label="Som"
              checked={alert.sound}
              onChange={(on) => changeAlert('sound', on)}
            />
            <CheckboxRow
              label="Vibrar"
              checked={alert.vibrate}
              onChange={(on) => changeAlert('vibrate', on)}
            />
          </View>
        </View>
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
  info: { gap: Spacing.two },
  infoLandscape: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  options: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.five },
  status: { textAlign: 'center', fontWeight: '600' },
});
