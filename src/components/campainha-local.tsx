import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, Stack } from 'expo-router';
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CheckboxRow } from '@/components/checkbox-row';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { HeaderIconButton } from '@/components/header-icon-button';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS, UTILITY_ICONS } from '@/constants/icons';
import { Fonts, PlayerColors, Radius, Spacing } from '@/constants/theme';
import { getBuzzerAlert, setBuzzerAlert } from '@/db/settings-repository';
import { buzzerWinner, type Side } from '@/domain/buzzer';
import type { TimerAlert } from '@/domain/timer';
import { useTimerAlert } from '@/hooks/use-timer-alert';

/** Tempo em que o resultado ignora toques, para o toque atrasado de quem perdeu não valer (RF-17.2). */
const LATE_TAP_MS = 800;

/** Campainha para duas pessoas neste celular (RF-17). `seletor` aparece com a sala aberta (RF-19.1). */
export function CampainhaLocal({ sessionId, seletor }: { sessionId: number; seletor: ReactNode }) {
  const db = useDatabase();
  const [alert, setAlert] = useState(() => getBuzzerAlert(db));
  const [winner, dispatch] = useReducer(buzzerWinner, null);
  const [configuring, setConfiguring] = useState(false);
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

  const leave = () => {
    // Fecha o resultado antes de sair, para o modal não ficar por cima da tela anterior.
    dispatch('reset');
    // Aberta direto pelo endereço (web), a tela não tem para onde voltar.
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/sessao/[id]', params: { id: String(sessionId) } });
  };

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderIconButton
              edge="right"
              icon={ACTION_ICONS.configurar}
              accessibilityLabel="Configurar campainha"
              onPress={() => setConfiguring(true)}
            />
          ),
        }}
      />
      {seletor && <View style={styles.seletor}>{seletor}</View>}
      <SafeAreaView
        edges={['bottom', 'left', 'right']}
        style={[styles.pads, landscape && styles.landscape]}>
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
      </SafeAreaView>
      <ConfirmDialog
        visible={configuring && winner === null}
        title="Configurar campainha"
        confirmLabel="Pronto"
        cancelLabel={null}
        onConfirm={() => setConfiguring(false)}
        onCancel={() => setConfiguring(false)}>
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
      </ConfirmDialog>
      {winner !== null && (
        <WinnerDialog winner={winner} onPlayAgain={() => dispatch('reset')} onLeave={leave} />
      )}
    </ThemedView>
  );
}

/** Resultado da rodada (RF-17.2). Montado a cada vitória, então sempre abre ignorando toques. */
function WinnerDialog({
  winner,
  onPlayAgain,
  onLeave,
}: {
  winner: Side;
  onPlayAgain: () => void;
  onLeave: () => void;
}) {
  const [locked, setLocked] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setLocked(false), LATE_TAP_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <ConfirmDialog
      visible
      title={'Jogador ' + winner + ' venceu!'}
      confirmLabel="Jogar de novo"
      cancelLabel="Sair"
      backdropCancels={false}
      locked={locked}
      onConfirm={onPlayAgain}
      onCancel={onLeave}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  seletor: { paddingHorizontal: Spacing.two, paddingTop: Spacing.two },
  pads: { flex: 1, padding: Spacing.two, gap: Spacing.two },
  landscape: { flexDirection: 'row' },
  pad: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.card,
    gap: Spacing.one,
    ...(Platform.OS === 'web' && { touchAction: 'none' as const }),
  },
  label: {
    fontSize: 26,
    fontFamily: Fonts.app,
    fontWeight: 600,
    color: 'white',
    textAlign: 'center',
    userSelect: 'none',
  },
});
