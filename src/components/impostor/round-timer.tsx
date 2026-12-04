import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Vibration, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatSeconds } from '@/domain/impostor';
import { useTheme } from '@/hooks/use-theme';

/** Vibração ao zerar o timer (IMP-04.3). */
const ALERT_PATTERN = [0, 400, 200, 400, 200, 400];

/**
 * Timer da rodada de dicas (IMP-04.2, IMP-04.3): começa sozinho, tem Reiniciar
 * (botão principal) e Pausar/Retomar. Ao zerar, vibra e avisa na tela, sem
 * encerrar a rodada.
 */
export function RoundTimer({
  seconds,
  savedLeftMs,
  onSave,
}: {
  seconds: number;
  /** IMP-08.1: tempo salvo da rodada; com ele, o timer volta pausado. */
  savedLeftMs: number | null;
  /** Chamado ao sair da tela ou minimizar o app, com o tempo que falta. */
  onSave: (leftMs: number) => void;
}) {
  const theme = useTheme();
  const total = seconds * 1000;
  // Enquanto corre, guarda quando acaba; pausado, guarda quanto falta.
  const [endsAt, setEndsAt] = useState<number | null>(() =>
    savedLeftMs == null ? Date.now() + total : null,
  );
  const [left, setLeft] = useState(savedLeftMs ?? total);

  // Guarda o tempo ao sair da tela ou minimizar o app (IMP-08.1).
  const saveRef = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    saveRef.current = () => onSave(endsAt == null ? left : Math.max(0, endsAt - Date.now()));
  });
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') saveRef.current();
    });
    return () => {
      subscription.remove();
      saveRef.current();
    };
  }, []);

  useEffect(() => {
    if (endsAt == null) return;
    const tick = () => {
      const remaining = Math.max(0, endsAt - Date.now());
      setLeft(remaining);
      if (remaining === 0) {
        setEndsAt(null);
        Vibration.vibrate(ALERT_PATTERN);
      }
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [endsAt]);

  const running = endsAt != null;
  const done = left === 0;
  const restart = () => {
    setLeft(total);
    setEndsAt(Date.now() + total);
  };
  const togglePause = () => {
    if (running) setEndsAt(null);
    else setEndsAt(Date.now() + left);
  };

  return (
    <View style={styles.container}>
      <ThemedText
        type="title"
        style={[styles.time, done && { color: theme.danger }]}
        accessibilityLabel={`Tempo restante: ${formatSeconds(Math.ceil(left / 1000))}`}
        accessibilityLiveRegion={done ? 'assertive' : 'none'}>
        {formatSeconds(Math.ceil(left / 1000))}
      </ThemedText>
      {done && (
        <ThemedText type="smallBold" themeColor="danger" style={styles.center}>
          Tempo esgotado!
        </ThemedText>
      )}
      <PrimaryButton label="Reiniciar" onPress={restart} />
      {!done && (
        <PrimaryButton
          label={running ? 'Pausar' : 'Retomar'}
          variant="secondary"
          onPress={togglePause}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    gap: Spacing.two,
  },
  time: {
    textAlign: 'center',
    fontSize: 64,
    lineHeight: 72,
    fontVariant: ['tabular-nums'],
  },
  center: {
    textAlign: 'center',
  },
});
