import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { ClosedVote } from '@/components/impostor/closed-vote';
import { Distribution } from '@/components/impostor/distribution';
import { Elimination } from '@/components/impostor/elimination';
import { RoundGuess } from '@/components/impostor/guess-question';
import { Result } from '@/components/impostor/result';
import { Round } from '@/components/impostor/round';
import { ImpostorSetup } from '@/components/impostor/setup';
import { KeepAwake } from '@/components/keep-awake';
import { useRoomAction } from '@/components/room-action';
import { SetupScreen } from '@/components/setup-screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { UndoHeader } from '@/components/undo-header';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import {
  answerImpostorGuess,
  cancelImpostorClosedVote,
  cancelImpostorGame,
  castImpostorBallot,
  confirmImpostorReveal,
  dismissImpostorNotice,
  endImpostorByGroup,
  guessImpostorDuringRound,
  impostorGameByIdQuery,
  saveImpostorTimer,
  startImpostorClosedVote,
  undoImpostor,
  voteImpostor,
} from '@/db/impostor-repository';
import { impostorGames, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { jogadoresVinculados, todosConectados } from '@/domain/online/lobby';
import { inRoom } from '@/domain/online/one-device';
import { asksForAnotherRound, canUndo, revealFor, undoLabel } from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import { useResultadoImpostorOnline } from '@/hooks/use-impostor-online';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useSessionRoom } from '@/hooks/use-session-room';
import { timerImpostor, votacaoImpostor } from '@/utils/timer-impostor';

/**
 * Partida de Impostor: distribuição secreta (IMP-02), rodada de dicas (IMP-04),
 * votação aberta e eliminação (IMP-05) e resultado (IMP-06). Cada passo é salvo
 * no banco (IMP-08.1); esta tela só mostra a fase atual.
 */
export default function ImpostorGameScreen() {
  const db = useDatabase();
  const { id, gameId: gameParam } = useLocalSearchParams<{ id: string; gameId: string }>();
  const sessionId = Number(id);
  const colors = usePlayerColors(sessionId);
  const gameId = Number(gameParam);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const row = useDbQuery(
    () => impostorGameByIdQuery(db, gameId).get() ?? null,
    [impostorGames],
    gameId,
  );
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [repeating, setRepeating] = useState(false);
  const roomAction = useRoomAction(sessionId, repeating && inRoom(row?.state.config));
  // IMP-10: quem caiu mantém o vínculo até o host escolher “Mostrar neste celular”.
  const aberta = useSessionRoom(sessionId);
  const sala = inRoom(row?.state.config) ? aberta : null;
  const hostId = sala?.hostId;
  const remote = sala ? jogadoresVinculados(sala.lobby) : [];
  const nameOf = (playerId: PlayerId) =>
    players.find((p) => p.id === playerId)?.name ??
    row?.state.names?.[playerId] ??
    'Jogador removido';
  useResultadoImpostorOnline(sessionId, row?.status === 'finished' ? row.state : null, nameOf);

  if (!row || row.status === 'cancelled') {
    return (
      <ThemedView style={styles.center}>
        <ThemedText themeColor="textSecondary">Esta partida de Impostor foi encerrada.</ThemedText>
      </ThemedView>
    );
  }

  const game = row.state;
  const notice = game.notice ?? null;
  const end = () => {
    setConfirmEnd(false);
    cancelImpostorGame(db, row.id);
    router.back();
  };
  // IMP-01.10: em "Mais uma rodada?", encerrar dá a vitória aos impostores.
  const groupEnds = asksForAnotherRound(game);
  const endByGroup = () => {
    setConfirmEnd(false);
    endImpostorByGroup(db, row.id);
  };

  if (repeating && game.phase === 'finished') {
    return (
      <ThemedView style={styles.container}>
        <SetupScreen footer={roomAction}>
          <ImpostorSetup
            sessionId={sessionId}
            repeat={game.config}
            oneDevice={!!game.config.oneDevice}
          />
        </SetupScreen>
      </ThemedView>
    );
  }

  // IMP-10.9: o celular do host só é dele quando todos os outros estão com o próprio.
  const { config, participants } = game;
  const others = config.wordSource === 'master' ? [config.masterId] : [];
  const ownPhone =
    sala?.conexao === 'conectada' &&
    participants.includes(sala.hostId) &&
    todosConectados(
      sala.lobby,
      sala.hostId,
      [...participants, ...others].filter((p) => p != null),
    );
  const ownReveal = ownPhone && game.phase === 'round' ? revealFor(game, sala.hostId) : null;

  const undoLast = () => undoImpostor(db, row.id);
  let content;
  // IMP-10.8: palpite que veio do aparelho do impostor, no meio da rodada.
  const pendingGuess = game.phase === 'round' && !notice ? game.pendingGuess : null;
  // IMP-06.4: a rodada de dicas tem o cabeçalho dela; as outras telas usam o daqui.
  const ownHeader = game.phase === 'round' && !notice && !pendingGuess;
  if (game.phase === 'voting') {
    // Passa e repassa em tela cheia, como a distribuição.
    return (
      <ThemedView style={styles.container}>
        <KeepAwake />
        <ClosedVote
          game={game}
          nameOf={nameOf}
          colors={colors}
          onVote={(targetId, voterId) => castImpostorBallot(db, row.id, targetId, voterId)}
          remote={remote}
          hostId={hostId}
          onCancel={() => cancelImpostorClosedVote(db, row.id)}
        />
      </ThemedView>
    );
  } else if (game.phase === 'distribution') {
    // Tela cheia, sem rolagem: o nome do jogador fica centralizado (IMP-09.3).
    return (
      <ThemedView style={styles.container}>
        <KeepAwake />
        <Distribution
          game={game}
          nameOf={nameOf}
          colors={colors}
          onConfirm={(playerId) => confirmImpostorReveal(db, row.id, playerId)}
          remote={remote}
          hostId={hostId}
        />
      </ThemedView>
    );
  } else if (game.phase === 'guess' || notice) {
    content = (
      <Elimination
        game={game}
        notice={notice}
        nameOf={nameOf}
        colors={colors}
        remote={remote}
        onAnswerGuess={(correct) => answerImpostorGuess(db, row.id, correct)}
        onContinue={() => dismissImpostorNotice(db, row.id)}
      />
    );
  } else if (pendingGuess) {
    const { playerId } = pendingGuess;
    content = (
      <RoundGuess
        game={game}
        playerId={playerId}
        nameOf={nameOf}
        colors={colors}
        remote={remote.includes(playerId)}
        onAnswer={(correct) => guessImpostorDuringRound(db, row.id, playerId, correct)}
      />
    );
  } else if (game.phase === 'finished') {
    content = (
      <Result
        game={game}
        nameOf={nameOf}
        colors={colors}
        onRepeat={() => setRepeating(true)}
        onMenu={() => router.back()}
      />
    );
  } else {
    content = (
      <Round
        game={game}
        nameOf={nameOf}
        colors={colors}
        onVote={(eliminatedId) => voteImpostor(db, row.id, eliminatedId)}
        onGuess={(playerId, correct) => guessImpostorDuringRound(db, row.id, playerId, correct)}
        onStartClosedVote={() => startImpostorClosedVote(db, row.id)}
        onUndo={undoLast}
        onSaveTimer={(leftMs) => saveImpostorTimer(db, row.id, leftMs)}
        onTimerChange={(estado) =>
          timerImpostor.publicar({ gameId: row.id, round: game.round, estado })
        }
        onOpenVoteChange={(open) =>
          votacaoImpostor.publicar(open ? { gameId: row.id, round: game.round } : null)
        }
        ownRole={
          ownReveal &&
          (ownReveal.role === 'innocent'
            ? { word: ownReveal.word, hint: null }
            : { word: null, hint: ownReveal.hint })
        }
        onEndGame={() => setConfirmEnd(true)}
      />
    );
  }

  return (
    <ThemedView style={styles.container}>
      <KeepAwake />
      {!ownHeader && (
        <UndoHeader
          key={notice ? 'eliminacao' : game.phase}
          label={undoLabel(game)}
          disabled={!!pendingGuess || !canUndo(game)}
          onUndo={undoLast}
          onEnd={game.phase === 'finished' ? undefined : () => setConfirmEnd(true)}
          // Pontos acumulados da sessão (IMP-07.2); voltar de lá leva ao resultado.
          consult={
            game.phase === 'finished' && !notice
              ? {
                  icon: ACTION_ICONS.vitoria,
                  label: 'Ver placar do Impostor',
                  onPress: () =>
                    router.push({
                      pathname: '/sessao/[id]/impostor',
                      params: { id: String(sessionId) },
                    }),
                }
              : undefined
          }
        />
      )}
      {/* Cada fase tem a rolagem e o rodapé dela (T4 e T5). */}
      {content}
      <ConfirmDialog
        visible={confirmEnd}
        title="Encerrar partida?"
        tone="danger"
        message={
          groupEnds
            ? 'Se encerrar, os impostores vencem. Se encerrar sem vencedor, ninguém pontua.'
            : 'A partida fica no histórico sem vencedor, e ninguém pontua.'
        }
        confirmLabel="Encerrar"
        secondaryAction={
          groupEnds
            ? {
                label: 'Encerrar sem vencedor',
                icon: ACTION_ICONS.semVencedor,
                variant: 'warning',
                onPress: end,
              }
            : undefined
        }
        onConfirm={groupEnds ? endByGroup : end}
        onCancel={() => setConfirmEnd(false)}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
});
