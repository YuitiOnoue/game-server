import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { GameHeader } from '@/components/game-header';
import { KeepAwake } from '@/components/keep-awake';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { PhraseTurn } from '@/components/online/phrase-turn';
import { InlinePlayerNames } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { applyPhraseAction, endPhraseGame, phraseGameQuery } from '@/db/phrase-game-repository';
import { phraseGames } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import type { PhraseAction } from '@/domain/adivinhe-a-frase';
import { phraseView } from '@/domain/online/adivinhe-a-frase';
import { situacao } from '@/domain/online/lobby';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { usePlayerColorSlots, usePlayerColors } from '@/hooks/use-player-colors';
import { useSalaHost } from '@/hooks/use-sala-host';

/** FRA-01 a FRA-04: o host joga pela mesma visão dos convidados e conduz a partida. */
export default function AdivinheAFraseScreen() {
  const db = useDatabase();
  const bottomInset = useBottomInsetPadding();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const sala = useSalaHost();
  const game = useDbQuery(() => phraseGameQuery(db, sessionId).get(), [phraseGames], sessionId);
  const slots = usePlayerColorSlots(sessionId);
  const colors = usePlayerColors(sessionId);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const ended = useRef(false);
  if (!game) return <NotFound message="Não há uma partida de Adivinhe a frase em andamento." />;

  const { state } = game;
  const room =
    sala.fase === 'aberta' && sala.sessionId === sessionId && sala.codigo === game.roomCode
      ? sala
      : null;
  const connected = room?.conexao === 'conectada';
  const roundEnd = connected && state.phase.kind === 'round-end';
  const startedAt = state.phase.kind === 'guessing' ? state.phase.startedAt : undefined;
  const view = room && phraseView(game.id, state, state.hostId, startedAt ?? 0, slots);
  const missing =
    room &&
    state.players.filter(
      ({ id }) => id !== state.hostId && situacao(room.lobby, id) !== 'conectado',
    );
  const send = (action: PhraseAction) => {
    if (connected) applyPhraseAction(db, sessionId, game.id, state.hostId, state.turn, action);
  };
  const end = () => {
    // Um segundo toque não acha mais a partida e tiraria o host das Pérolas da partida.
    if (ended.current) return;
    ended.current = true;
    const resultId = endPhraseGame(db, sessionId, game.id);
    if (resultId !== null) {
      router.replace({
        pathname: '/sessao/[id]/adivinhe-a-frase-perolas',
        params: { id: String(sessionId), resultado: String(resultId), sala: '1' },
      });
      return;
    }
    router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } });
  };

  return (
    <ThemedView style={styles.container}>
      <KeepAwake />
      <GameHeader onEnd={() => setConfirmEnd(true)} />
      <KeyboardAvoidingScreen>
        <ScrollView
          // Sem rodapé, o conteúdo deixa o espaço da barra de navegação do sistema.
          contentContainerStyle={[styles.content, !roundEnd && bottomInset]}
          keyboardShouldPersistTaps="handled">
          {!room && (
            <Notice text="A sala desta partida foi fechada. Encerre para começar outra partida." />
          )}
          {room && !connected && <Notice text="Reconectando à sala…" />}
          {connected && missing && missing.length > 0 && (
            <Notice
              accessibilityLabel={`Aguardando reconexão: ${missing.map(({ name }) => name).join(', ')}.`}
              text={
                <>
                  Aguardando reconexão:{' '}
                  <InlinePlayerNames
                    names={missing.map(({ id, name }) => ({ name, color: colors[id] }))}
                  />
                  .
                </>
              }
            />
          )}
          {connected && view && <PhraseTurn view={view} send={send} startedAt={startedAt} />}
        </ScrollView>
        {roundEnd && (
          <ScreenFooter>
            <PrimaryButton
              label="Usar as outras frases"
              icon={ACTION_ICONS.repetir}
              onPress={() => send({ kind: 'next-round', reuse: true })}
            />
            <PrimaryButton
              label="Escrever frases novas"
              icon={ACTION_ICONS.criar}
              variant="secondary"
              onPress={() => send({ kind: 'next-round', reuse: false })}
            />
          </ScreenFooter>
        )}
      </KeyboardAvoidingScreen>
      <ConfirmDialog
        visible={confirmEnd}
        title="Encerrar partida?"
        tone="danger"
        confirmLabel="Encerrar"
        onConfirm={end}
        onCancel={() => setConfirmEnd(false)}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { ...ScreenContent, gap: Spacing.three },
});
