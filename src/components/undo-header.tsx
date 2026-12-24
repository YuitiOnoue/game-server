import { useState, type ComponentProps } from 'react';

import { GameHeader } from '@/components/game-header';
import { UndoDialog } from '@/components/undo-dialog';

/**
 * Cabeçalho do resultado de um jogo (guia de interface, T5): "Desfazer", com confirmação
 * (RF-11.3), e a tela de consulta, quando existe. O jogo já acabou, então não há "Encerrar".
 */
export function UndoHeader({
  label,
  disabled,
  onUndo,
  consult,
}: {
  /** O que será desfeito (ex.: "Desfazer fim da partida"). */
  label: string;
  disabled: boolean;
  onUndo: () => void;
  consult?: ComponentProps<typeof GameHeader>['consult'];
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <GameHeader
        undo={{ label, disabled, onPress: () => setConfirming(true) }}
        consult={consult}
      />
      <UndoDialog
        visible={confirming}
        label={label}
        onConfirm={() => {
          setConfirming(false);
          onUndo();
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
