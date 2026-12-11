import { CountdownTimer } from '@/components/countdown-timer';

/** IMP-04.3: no Impostor, o alerta é só vibração e o aviso na tela, sem som. */
const IMPOSTOR_ALERT = { vibrate: true, sound: false };

/**
 * Timer da rodada de dicas (IMP-04.2, IMP-04.3): espera "Começar" (RF-04.15), depois
 * tem Reiniciar (botão principal) e Pausar/Retomar. Ao zerar, vibra e avisa na tela, sem
 * encerrar a rodada. É o timer genérico (RF-04) com o alerta do Impostor.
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
  return (
    <CountdownTimer
      seconds={seconds}
      alert={IMPOSTOR_ALERT}
      savedLeftMs={savedLeftMs}
      onSave={onSave}
    />
  );
}
