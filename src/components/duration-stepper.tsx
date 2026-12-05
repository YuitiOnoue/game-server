import { Stepper } from '@/components/stepper';
import { formatSeconds, MAX_TIMER_SECONDS, MIN_TIMER_SECONDS, stepDuration } from '@/domain/timer';

/** Duração do timer em "m:ss", com passos maiores para tempos longos (RF-04.5). */
export function DurationStepper({
  value,
  onChange,
  label = 'duração',
}: {
  value: number;
  onChange: (seconds: number) => void;
  label?: string;
}) {
  return (
    <Stepper
      value={value}
      min={MIN_TIMER_SECONDS}
      max={MAX_TIMER_SECONDS}
      // O passo depende do valor: o Stepper só informa a direção (±1).
      step={1}
      onChange={(next) => onChange(stepDuration(value, next > value ? 1 : -1))}
      label={label}
      format={formatSeconds}
    />
  );
}
