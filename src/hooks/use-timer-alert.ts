import { useAudioPlayer } from 'expo-audio';
import { useCallback } from 'react';
import { Vibration } from 'react-native';

import type { TimerAlert } from '@/domain/timer';

/** Vibração ao zerar o timer (RF-04.3, IMP-04.3). */
const VIBRATION_PATTERN = [0, 400, 200, 400, 200, 400];
const BEEP = require('@/assets/sounds/alerta-timer.wav');

/**
 * Devolve a função que dispara o alerta do timer (RF-04.3): vibração e/ou bipe,
 * conforme a configuração.
 */
export function useTimerAlert(alert: TimerAlert): () => void {
  const player = useAudioPlayer(alert.sound ? BEEP : null);
  const { vibrate, sound } = alert;
  return useCallback(() => {
    if (vibrate) Vibration.vibrate(VIBRATION_PATTERN);
    if (sound) {
      player
        .seekTo(0)
        .then(() => player.play())
        .catch(() => {
          // Sem som (ex.: navegador bloqueou): a vibração e o aviso na tela bastam.
        });
    }
  }, [player, vibrate, sound]);
}
