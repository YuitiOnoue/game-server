import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { GameHeader } from '@/components/game-header';
import { KeepAwake } from '@/components/keep-awake';
import { NotFound } from '@/components/not-found';
import { SecretOrderDistribution } from '@/components/ordem-secreta/distribution';
import {
  SecretOrderResult,
  SecretOrderReveal,
  SecretOrderSort,
} from '@/components/ordem-secreta/round';
import { ThemedView } from '@/components/themed-view';
import {
  activeSecretOrderQuery,
  cancelSecretOrderRound,
  secretOrderQuery,
  startSecretOrderRound,
  updateSecretOrderRound,
} from '@/db/ordem-secreta-repository';
import { players, secretOrderRounds } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { faltaNaSala } from '@/domain/online/lobby';
import {
  confirmSecretOrder,
  confirmSecretOrderNumber,
  MAX_SECRET_ORDER_PLAYERS,
  MIN_SECRET_ORDER_PLAYERS,
  revealSecretOrderNumber,
  SECRET_ORDER,
  secretOrderHostReviewNumber,
  setSecretOrder,
  swapSecretOrder,
  type SecretOrderRound,
} from '@/domain/ordem-secreta';
import { useOrdemSecretaFim } from '@/hooks/use-ordem-secreta-online';
import { useJogoNaSala, useSalaDoJogo } from '@/hooks/use-sala-do-jogo';
import { useSessionRoom } from '@/hooks/use-session-room';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { salaHost } from '@/utils/sala-host';

export default function OrdemSecretaScreen() {
  const db = useDatabase();
  const { id, rodada } = useLocalSearchParams<{ id: string; rodada?: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const [cancelOpen, setCancelOpen] = useState(false);
  const game = useDbQuery(
    () =>
      rodada
        ? secretOrderQuery(db, sessionId, Number(rodada)).get()
        : activeSecretOrderQuery(db, sessionId).get(),
    [secretOrderRounds],
    `${id}:${rodada ?? ''}`,
  );
  const roster = useDbQuery(() => sessionPlayersQuery(db, sessionId).all(), [players], sessionId);

  const room = useSessionRoom(sessionId);
  const sameRoom = !!room && room.codigo === game?.state.online?.roomCode;
  const missing =
    sameRoom &&
    faltaNaSala(
      room,
      roster.map(({ id }) => id),
    );
  const devices = useSalaDoJogo(sessionId, !sameRoom);
  const roomBusy =
    useJogoNaSala(
      db,
      sameRoom && game?.state.phase === 'fim' ? sessionId : null,
      room?.codigo ?? null,
    ) !== null;
  useOrdemSecretaFim(sessionId, game?.id, game?.state, sameRoom && !roomBusy);

  const backToSession = () => router.dismissTo({ pathname: '/sessao/[id]', params: { id } });
  if (!game) return <NotFound message="Rodada não encontrada." title={SECRET_ORDER} />;

  const { id: roundId, state } = game;
  const change = (action: (current: SecretOrderRound) => SecretOrderRound) =>
    updateSecretOrderRound(db, sessionId, roundId, action);
  const playing = state.phase !== 'fim';
  const hostNumber = secretOrderHostReviewNumber(state, devices?.hostId);

  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen options={{ title: SECRET_ORDER }} />
      {playing && <KeepAwake />}
      <GameHeader
        endLabel="Encerrar rodada"
        onEnd={playing ? () => setCancelOpen(true) : undefined}
      />
      <ConfirmDialog
        visible={cancelOpen}
        title="Encerrar a rodada?"
        message="Apenas rodadas concluídas entram no histórico."
        confirmLabel="Encerrar"
        tone="danger"
        onCancel={() => setCancelOpen(false)}
        onConfirm={() => {
          cancelSecretOrderRound(db, sessionId, roundId);
          setCancelOpen(false);
          backToSession();
        }}
      />
      {state.phase === 'distribuir' ? (
        <SecretOrderDistribution
          key={roundId}
          round={state}
          colors={colors}
          room={devices}
          hostNumber={hostNumber}
          onConfirm={(playerId) => change((current) => confirmSecretOrderNumber(current, playerId))}
        />
      ) : state.phase === 'ordenar' ? (
        <SecretOrderSort
          key={roundId}
          round={state}
          colors={colors}
          hostNumber={hostNumber}
          onOrder={(order) => change((current) => setSecretOrder(current, order))}
          onConfirm={(order) =>
            change((current) => confirmSecretOrder(setSecretOrder(current, order)))
          }
        />
      ) : state.phase === 'revelar' ? (
        <SecretOrderReveal
          key={roundId}
          round={state}
          colors={colors}
          hostNumber={hostNumber}
          onReveal={(step) => change((current) => revealSecretOrderNumber(current, step))}
          onSwap={(first, second) => change((current) => swapSecretOrder(current, first, second))}
        />
      ) : (
        <SecretOrderResult
          round={state}
          colors={colors}
          canRepeat={
            !roomBusy &&
            !missing &&
            roster.length >= MIN_SECRET_ORDER_PLAYERS &&
            roster.length <= MAX_SECRET_ORDER_PLAYERS
          }
          onRepeat={() => {
            if (sameRoom) {
              const current = salaHost.getSnapshot();
              if (
                current.fase !== 'aberta' ||
                current.sessionId !== sessionId ||
                current.codigo !== room.codigo ||
                faltaNaSala(
                  current,
                  sessionPlayersQuery(db, sessionId)
                    .all()
                    .map(({ id }) => id),
                )
              ) {
                return;
              }
            }
            const next = startSecretOrderRound(db, sessionId, state.theme, {
              allowSwap: state.allowSwap === true,
              shuffleOrder: state.shuffleOrder === true,
              roomCode: sameRoom ? room.codigo : undefined,
            });
            if (next !== null) {
              router.replace({
                pathname: '/sessao/[id]/ordem-secreta',
                params: { id, rodada: String(next) },
              });
            }
          }}
          onMenu={backToSession}
        />
      )}
    </ThemedView>
  );
}
