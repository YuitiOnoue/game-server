import { useState } from 'react';

import { ConfirmDialog } from '@/components/confirm-dialog';

/**
 * Confirmação do "Desfazer" dos jogos (RF-11.3). O ícone do cabeçalho não tem texto, então é
 * aqui que a pessoa lê o que vai ser desfeito.
 */
export function UndoDialog({
  visible,
  label,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  /** O mesmo nome acessível do ícone (ex.: "Desfazer pontos"). */
  label: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  // Confirmar já troca o nome do ícone; o título fica o mesmo enquanto o diálogo some.
  const [shownLabel, setShownLabel] = useState(label);
  if (visible && label !== shownLabel) setShownLabel(label);
  return (
    <ConfirmDialog
      visible={visible}
      title={`${shownLabel}?`}
      message="Não dá para refazer depois."
      confirmLabel="Desfazer"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
