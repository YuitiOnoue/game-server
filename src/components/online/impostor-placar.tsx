import { ConfirmDialog } from '@/components/confirm-dialog';
import { ScoreRows } from '@/components/online/shared-score';
import type { PublicScore } from '@/domain/online/shared-score';

/** RF-14.14: pontos acumulados do Impostor, abertos pelo ícone do cabeçalho na espera. */
export function ImpostorPlacar({
  visible,
  scores,
  fechar,
}: {
  visible: boolean;
  scores: PublicScore[];
  fechar: () => void;
}) {
  return (
    <ConfirmDialog
      visible={visible}
      title="Pontos no Impostor"
      confirmLabel="Fechar"
      cancelLabel={null}
      onConfirm={fechar}
      onCancel={fechar}>
      <ScoreRows scores={scores} />
    </ConfirmDialog>
  );
}
