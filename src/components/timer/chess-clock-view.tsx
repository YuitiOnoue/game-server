import { usePreventRemove } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import {
  checkChessFlag,
  chessRemaining,
  createChessClock,
  formatChessTime,
  pauseChessClock,
  pressChessSide,
  resumeChessClock,
  type ChessClock,
  type ChessSide,
} from '@/domain/chess-clock';
import { formatTimeControl, type TimerAlert } from '@/domain/timer';
import { useOnLeave, useTicker } from '@/hooks/use-app-lifecycle';
import { useTheme } from '@/hooks/use-theme';
import { useTimerAlert } from '@/hooks/use-timer-alert';

const SIDE_NAMES = ['Lado de cima', 'Lado de baixo'] as const;

/**
 * RF-04.10: relógio de xadrez com a tela dividida em dois botões grandes. O de cima
 * fica de cabeça para baixo, virado para quem senta do outro lado da mesa.
 */
export function ChessClockView({
  clock,
  alert,
  onChange,
  onNew,
}: {
  clock: ChessClock;
  alert: TimerAlert;
  onChange: (clock: ChessClock) => void;
  onNew: () => void;
}) {
  const fireAlert = useTimerAlert(alert);
  const [now, setNow] = useState(() => Date.now());
  const [confirm, setConfirm] = useState<'restart' | 'back' | null>(null);
  const running = clock.runningSince !== null;
  const started = clock.current !== null;
  // Marca que o relógio foi descartado, para a pausa ao sair da tela não trazê-lo de volta.
  const discarded = useRef(false);

  const backToSettings = () => {
    discarded.current = true;
    onNew();
  };
  // RF-04.14: voltar sai do relógio para a configuração; depois de começar, pede confirmação.
  const requestBack = () => (started ? setConfirm('back') : backToSettings());

  // Décimos de segundo abaixo de 10 s: o relógio atualiza a cada 0,1 s.
  useTicker(
    running,
    () => {
      const time = Date.now();
      setNow(time);
      const result = checkChessFlag(clock, time);
      if (result.flagged) {
        fireAlert();
        onChange(result.clock);
      }
    },
    100,
  );

  // Ao sair da tela ou minimizar o app, o relógio pausa e fica salvo.
  useOnLeave(() => {
    if (!discarded.current && clock.runningSince !== null) {
      onChange(pauseChessClock(clock, Date.now()));
    }
  });

  // A seta do topo e o voltar do Android também levam para a configuração (RF-04.14).
  usePreventRemove(true, requestBack);

  // Três botões na linha: em tela estreita, o ícone vai para cima e a palavra não parte.
  const { width, fontScale } = useWindowDimensions();
  const iconPosition = width / fontScale < 390 ? 'top' : 'left';

  const side = (index: ChessSide) => (
    <ChessSideButton
      clock={clock}
      side={index}
      now={now}
      onPress={() => onChange(pressChessSide(clock, index, Date.now()))}
      flipped={index === 0}
    />
  );

  return (
    <View style={styles.container}>
      {side(0)}
      <View style={styles.bar}>
        {started && clock.flagged === null && (
          <PrimaryButton
            label={running ? 'Pausar' : 'Retomar'}
            icon={running ? 'pause' : 'play'}
            variant="secondary"
            size="medium"
            iconPosition={iconPosition}
            style={styles.barButton}
            onPress={() =>
              onChange(
                running ? pauseChessClock(clock, Date.now()) : resumeChessClock(clock, Date.now()),
              )
            }
          />
        )}
        <PrimaryButton
          label="Reiniciar"
          icon="restart"
          variant="warning"
          size="medium"
          iconPosition={iconPosition}
          style={styles.barButton}
          onPress={() =>
            started ? setConfirm('restart') : onChange(createChessClock(clock.control))
          }
        />
        <PrimaryButton
          label="Voltar"
          icon="arrow-left"
          variant="secondary"
          size="medium"
          iconPosition={iconPosition}
          style={styles.barButton}
          accessibilityLabel={`Voltar para a configuração (${formatTimeControl(clock.control)})`}
          onPress={requestBack}
        />
      </View>
      {side(1)}

      <ConfirmDialog
        visible={confirm !== null}
        title={confirm === 'restart' ? 'Reiniciar o relógio?' : 'Voltar para a configuração?'}
        message={
          confirm === 'restart'
            ? `Os dois lados voltam para ${formatTimeControl(clock.control)}.`
            : 'O tempo dos dois lados é descartado.'
        }
        confirmLabel={confirm === 'restart' ? 'Reiniciar' : 'Voltar'}
        tone={confirm === 'restart' ? 'warning' : 'danger'}
        onConfirm={() => {
          const action = confirm;
          setConfirm(null);
          if (action === 'restart') onChange(createChessClock(clock.control));
          else backToSettings();
        }}
        onCancel={() => setConfirm(null)}
      />
    </View>
  );
}

function ChessSideButton({
  clock,
  side,
  now,
  onPress,
  flipped,
}: {
  clock: ChessClock;
  side: ChessSide;
  now: number;
  onPress: () => void;
  flipped: boolean;
}) {
  const theme = useTheme();
  const left = chessRemaining(clock, side, now);
  const isCurrent = clock.current === side;
  const flagged = clock.flagged === side;
  const running = clock.runningSince !== null;
  const colors = flagged
    ? { bg: theme.dangerFill, fg: theme.onAccent }
    : isCurrent && running
      ? { bg: theme.accent, fg: theme.onAccent }
      : isCurrent
        ? { bg: theme.accentSoft, fg: theme.onAccentSoft }
        : { bg: theme.backgroundElement, fg: theme.text };
  const status = flagged
    ? 'Tempo esgotado'
    : clock.current === null
      ? 'Toque para começar o tempo do outro lado'
      : isCurrent && !running && clock.flagged === null
        ? 'Pausado'
        : `Lances: ${clock.moves[side]}`;
  const time = formatChessTime(left);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${SIDE_NAMES[side]}: ${time}`}
      accessibilityHint={status}
      onPress={onPress}
      style={({ pressed }) => [
        styles.side,
        { backgroundColor: colors.bg },
        flipped && styles.flipped,
        pressed && styles.pressed,
      ]}>
      <ThemedText style={[styles.time, { color: colors.fg }]}>{time}</ThemedText>
      <ThemedText type="smallBold" style={[styles.status, { color: colors.fg }]}>
        {status}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  side: {
    flex: 1,
    borderRadius: Radius.panel,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
    gap: Spacing.two,
  },
  flipped: {
    transform: [{ rotate: '180deg' }],
  },
  pressed: {
    opacity: 0.85,
  },
  time: {
    fontSize: 88,
    lineHeight: 100,
    fontWeight: 600,
    fontVariant: ['tabular-nums'],
  },
  status: {
    textAlign: 'center',
  },
  bar: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  barButton: {
    flex: 1,
  },
});
