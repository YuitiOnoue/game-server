import { useState } from 'react';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { GameHeader, type scoreTimeline } from '@/components/game-header';
import { UndoDialog } from '@/components/undo-dialog';
import { ACTION_ICONS } from '@/constants/icons';
import { applyMatchAction } from '@/db/matches-repository';
import { undoLabel, type MatchState } from '@/domain/match';

/**
 * Ícones do cabeçalho de um jogo próprio que usa a partida da sessão (Stop, Palavra proibida, Meu
 * top 5), com as confirmações de desfazer (RF-11.3) e de encerrar (RF-05.11).
 */
export function MatchHeader({
  matchId,
  state,
  lost,
  onUndo,
  consult,
}: {
  matchId: number;
  state: MatchState;
  /** O que fica fora do placar ao encerrar agora (ex.: "os pontos desta rodada"). */
  lost?: string;
  /** Desfaz a última jogada. Sem ele, o jogo não tem Desfazer. */
  onUndo?: () => void;
  consult?: ReturnType<typeof scoreTimeline>;
}) {
  const db = useDatabase();
  const [confirmar, setConfirmar] = useState<'desfazer' | 'encerrar' | null>(null);
  const desfazer = state.undo ? undoLabel[state.undo.action] : 'Desfazer';
  const encerrar = (stopped: boolean) => {
    setConfirmar(null);
    applyMatchAction(db, matchId, { type: 'finish', stopped });
  };
  return (
    <>
      <GameHeader
        undo={
          onUndo && {
            label: desfazer,
            disabled: !state.undo,
            onPress: () => setConfirmar('desfazer'),
          }
        }
        onEnd={() => setConfirmar('encerrar')}
        consult={consult}
      />
      <UndoDialog
        visible={confirmar === 'desfazer'}
        label={desfazer}
        onConfirm={() => {
          setConfirmar(null);
          onUndo?.();
        }}
        onCancel={() => setConfirmar(null)}
      />
      <ConfirmDialog
        visible={confirmar === 'encerrar'}
        title="Encerrar partida?"
        tone="danger"
        message={`O resultado é calculado pelo placar atual${lost ? `, sem ${lost}` : ''}.`}
        confirmLabel="Encerrar"
        onConfirm={() => encerrar(false)}
        secondaryAction={{
          label: 'Encerrar sem vencedor',
          icon: ACTION_ICONS.semVencedor,
          variant: 'warning',
          onPress: () => encerrar(true),
        }}
        onCancel={() => setConfirmar(null)}
      />
    </>
  );
}
