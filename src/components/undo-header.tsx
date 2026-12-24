import { useState, type ComponentProps } from 'react';

import { GameHeader } from '@/components/game-header';
import { UndoDialog } from '@/components/undo-dialog';

/**
 * Cabeçalho com "Desfazer" e a confirmação dele (RF-11.3), mais a tela de consulta, quando
 * existe. No resultado de um jogo (guia de interface, T5) não há "Encerrar", porque ele já acabou.
 */
export function UndoHeader({
  label,
  disabled,
  onUndo,
  onEnd,
  consult,
}: {
  /** O que será desfeito (ex.: "Desfazer fim da partida"). */
  label: string;
  disabled: boolean;
  onUndo: () => void;
  /** "Encerrar partida", numa fase com o jogo em andamento. A confirmação é da tela. */
  onEnd?: () => void;
  consult?: ComponentProps<typeof GameHeader>['consult'];
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <GameHeader
        undo={{ label, disabled, onPress: () => setConfirming(true) }}
        endLabel="Encerrar partida"
        onEnd={onEnd}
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
