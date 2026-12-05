import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { formatRemaining, type TimerAlert } from '@/domain/timer';
import { useTheme } from '@/hooks/use-theme';
import { useTimerAlert } from '@/hooks/use-timer-alert';

type CountdownTimerProps = {
  seconds: number;
  alert: TimerAlert;
  /** Começa correndo (padrão) ou parado, esperando "Iniciar". */
  autoStart?: boolean;
  /** Tempo salvo; com ele, o timer volta pausado de onde parou (IMP-08.1). */
  savedLeftMs?: number | null;
  /** Chamado ao sair da tela ou minimizar o app, com o tempo que falta. */
  onSave?: (leftMs: number) => void;
  /** Chamado uma vez quando o tempo zera, depois do alerta. */
  onExpire?: () => void;
  /** Tamanho do número: `large` para telas só do timer. */
  size?: 'medium' | 'large';
};

/**
 * Contagem regressiva com Reiniciar e Pausar/Retomar (RF-04.1, RF-04.4). Ao zerar,
 * dispara o alerta (RF-04.3) e mostra "Tempo esgotado!", sem fazer mais nada sozinho.
 * Usado no timer da sessão, na partida e na rodada de dicas do Impostor.
 */
export function CountdownTimer({
  seconds,
  alert,
  autoStart = true,
  savedLeftMs = null,
  onSave,
  onExpire,
  size = 'medium',
}: CountdownTimerProps) {
  const theme = useTheme();
  const fireAlert = useTimerAlert(alert);
  const total = seconds * 1000;
  // Enquanto corre, guarda quando acaba; pausado, guarda quanto falta.
  const [endsAt, setEndsAt] = useState<number | null>(() =>
    savedLeftMs == null && autoStart ? Date.now() + total : null,
  );
  const [left, setLeft] = useState(savedLeftMs ?? total);
  const [started, setStarted] = useState(savedLeftMs != null || autoStart);

  // Guarda o tempo ao sair da tela ou minimizar o app.
  const saveRef = useRef<() => void>(() => {});
  const expireRef = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    // Sem "Iniciar", não há o que guardar: volta parado no início.
    saveRef.current = () => {
      if (started) onSave?.(endsAt == null ? left : Math.max(0, endsAt - Date.now()));
    };
    expireRef.current = () => {
      fireAlert();
      onExpire?.();
    };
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
        expireRef.current();
      }
    };
    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [endsAt]);

  const running = endsAt != null;
  const done = left === 0;
  const restart = () => {
    setStarted(true);
    setLeft(total);
    setEndsAt(Date.now() + total);
  };
  const togglePause = () => {
    if (running) setEndsAt(null);
    else setEndsAt(Date.now() + left);
  };
  const text = formatRemaining(left);

  return (
    <View style={styles.container}>
      <ThemedText
        type="title"
        style={[styles.time, size === 'large' && styles.timeLarge, done && { color: theme.danger }]}
        accessibilityLabel={`Tempo restante: ${text}`}
        accessibilityLiveRegion={done ? 'assertive' : 'none'}>
        {text}
      </ThemedText>
      {done && (
        <ThemedText type="smallBold" themeColor="danger" style={styles.center}>
          Tempo esgotado!
        </ThemedText>
      )}
      <PrimaryButton label={started ? 'Reiniciar' : 'Iniciar'} onPress={restart} />
      {started && !done && (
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
  timeLarge: {
    fontSize: 96,
    lineHeight: 108,
  },
  center: {
    textAlign: 'center',
  },
});
