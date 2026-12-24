import { CheckboxRow } from '@/components/checkbox-row';
import { ConfirmDialog } from '@/components/confirm-dialog';
import type { TimerAlert } from '@/domain/timer';

/** RF-19.7: som e vibração deste aparelho, abertos pelo ícone do cabeçalho. */
export function CampainhaConfig({
  visible,
  alerta,
  mudar,
  fechar,
}: {
  visible: boolean;
  alerta: TimerAlert;
  mudar: (opcao: keyof TimerAlert, ligada: boolean) => void;
  fechar: () => void;
}) {
  return (
    <ConfirmDialog
      visible={visible}
      title="Configurar campainha"
      message="Vale só para este celular."
      confirmLabel="Pronto"
      cancelLabel={null}
      onConfirm={fechar}
      onCancel={fechar}>
      <CheckboxRow
        label="Som"
        checked={alerta.sound}
        onChange={(ligada) => mudar('sound', ligada)}
      />
      <CheckboxRow
        label="Vibrar"
        checked={alerta.vibrate}
        onChange={(ligada) => mudar('vibrate', ligada)}
      />
    </ConfirmDialog>
  );
}
