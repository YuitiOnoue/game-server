import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { TimerReadout } from '@/components/timer-readout';
import { Spacing } from '@/constants/theme';
import { formatRemaining, type CountdownState, type TimerAlert } from '@/domain/timer';
import { useLatest, useOnLeave, useTicker } from '@/hooks/use-app-lifecycle';
import { useTimerAlert } from '@/hooks/use-timer-alert';

type CountdownTimerProps = {
  seconds: number;
  alert: TimerAlert;
  /** Começa parado, esperando "Começar" (padrão, RF-04.15), ou já correndo. */
  autoStart?: boolean;
  /** Tempo salvo; com ele, o timer volta pausado de onde parou (IMP-08.1). */
  savedLeftMs?: number | null;
  /** Chamado ao sair da tela ou minimizar o app, com o tempo que falta. */
  onSave?: (leftMs: number) => void;
  /** Chamado ao abrir e a cada começo, pausa, reinício, fim ou saída da tela (IMP-10.6). */
  onChange?: (state: CountdownState) => void;
  /** Chamado uma vez quando o tempo zera, depois do alerta. */
  onExpire?: () => void;
  /** O alerta continua imediato, mas a ação espera o diálogo fechar (RF-04.6). */
  deferExpire?: boolean;
  /** Tamanho do número: `large` para telas só do timer. */
  size?: 'medium' | 'large';
  /** Cor de Começar, Pausar e Retomar: `secondary` quando a tela já tem outra ação principal. */
  buttonVariant?: 'primary' | 'secondary';
};

/**
 * Contagem regressiva com um botão que muda de Começar para Pausar e Retomar (RF-04.15).
 * Reiniciar só aparece com o tempo parado, para um toque sem querer não perder a contagem.
 * Ao zerar, dispara o alerta (RF-04.3) e mostra "Tempo esgotado!", sem fazer mais nada sozinho.
 */
export function CountdownTimer({
  seconds,
  alert,
  autoStart = false,
  savedLeftMs = null,
  onSave,
  onChange,
  onExpire,
  deferExpire = false,
  size = 'medium',
  buttonVariant = 'primary',
}: CountdownTimerProps) {
  const fireAlert = useTimerAlert(alert);
  const total = seconds * 1000;
  // Enquanto corre, guarda quando acaba; pausado, guarda quanto falta.
  const [endsAt, setEndsAt] = useState<number | null>(() =>
    savedLeftMs == null && autoStart ? Date.now() + total : null,
  );
  const [left, setLeft] = useState(savedLeftMs ?? total);
  const [started, setStarted] = useState(savedLeftMs != null || autoStart);

  // O timer é remontado a cada vez. Uma ação pendente nunca passa para o próximo jogador.
  const pendingExpire = useRef(false);
  useEffect(() => {
    if (!pendingExpire.current || deferExpire) return;
    pendingExpire.current = false;
    onExpire?.();
  }, [deferExpire, onExpire]);

  // Guarda o tempo ao sair da tela ou minimizar o app. Sem "Começar", não há o que
  // guardar: volta parado no início.
  useOnLeave(() => {
    if (started) onSave?.(endsAt == null ? left : Math.max(0, endsAt - Date.now()));
  });

  useTicker(endsAt != null, () => {
    if (endsAt == null) return;
    const remaining = Math.max(0, endsAt - Date.now());
    setLeft(remaining);
    if (remaining === 0) {
      setEndsAt(null);
      fireAlert();
      if (deferExpire && onExpire) pendingExpire.current = true;
      else onExpire?.();
    }
  });

  // Ao sair da tela, o timer fica parado de onde estava (IMP-08.1).
  const latest = useLatest({ endsAt, left, onChange });
  const stoppedAt = endsAt == null ? left : null;
  useEffect(() => {
    latest.current.onChange?.(endsAt != null ? { endsAt } : { leftMs: stoppedAt ?? 0 });
  }, [endsAt, latest, stoppedAt]);
  useEffect(
    () => () => {
      const last = latest.current;
      const leftMs = last.endsAt == null ? last.left : Math.max(0, last.endsAt - Date.now());
      last.onChange?.({ leftMs });
    },
    [latest],
  );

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
      <TimerReadout text={text} label="Tempo restante" large={size === 'large'} expired={done} />
      {done && (
        <ThemedText type="smallBold" themeColor="danger" style={styles.center}>
          Tempo esgotado!
        </ThemedText>
      )}
      {!done && (
        <PrimaryButton
          label={running ? 'Pausar' : started ? 'Retomar' : 'Começar'}
          icon={running ? 'pause' : 'play'}
          variant={buttonVariant}
          onPress={started ? togglePause : restart}
        />
      )}
      {started && !running && (
        <PrimaryButton
          label="Reiniciar"
          icon="restart"
          variant="warning"
          size="medium"
          onPress={restart}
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
  center: {
    textAlign: 'center',
  },
});
