import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Card } from '@/components/card';
import { CheckboxRow } from '@/components/checkbox-row';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { GameHeader } from '@/components/game-header';
import { KeepAwake } from '@/components/keep-awake';
import { MostLikelySetup } from '@/components/most-likely-setup';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { MostLikelyFullResult } from '@/components/online/most-likely-result';
import {
  MostLikelyQuestionDialog,
  MostLikelyRound,
  MostLikelyWriting,
} from '@/components/online/most-likely-round';
import { PrimaryButton } from '@/components/primary-button';
import { useRoomAction } from '@/components/room-action';
import { ScreenFooter } from '@/components/screen-footer';
import { SetupScreen } from '@/components/setup-screen';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  controlMostLikely,
  mostLikelyGameQuery,
  receiveMostLikelyAction,
  saveMostLikelyQuestions,
} from '@/db/quem-e-mais-provavel-repository';
import { mostLikelyGames } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import {
  mostLikelyMessage,
  telaMostLikely,
  type MostLikelyAction,
} from '@/domain/online/quem-e-mais-provavel';
import { mostLikelySummary, type MostLikelyGame } from '@/domain/quem-e-mais-provavel';
import { useMostLikelyEndOnline } from '@/hooks/use-most-likely-online';
import { useSessionRoom } from '@/hooks/use-session-room';

export default function MostLikelyScreen() {
  const { id, matchId, historico } = useLocalSearchParams<{
    id: string;
    matchId?: string;
    historico?: string;
  }>();
  const sessionId = Number(id);
  const roomAction = useRoomAction(sessionId, true);
  return (
    <ThemedView style={styles.container}>
      {matchId ? (
        <Game
          key={matchId}
          sessionId={sessionId}
          matchId={Number(matchId)}
          history={historico === '1'}
        />
      ) : (
        <SetupScreen footer={roomAction}>
          <MostLikelySetup
            sessionId={sessionId}
            onStarted={(gameId) => router.setParams({ matchId: String(gameId) })}
          />
        </SetupScreen>
      )}
    </ThemedView>
  );
}

function Game({
  sessionId,
  matchId,
  history,
}: {
  sessionId: number;
  matchId: number;
  history: boolean;
}) {
  const db = useDatabase();
  const room = useSessionRoom(sessionId);
  const row = useDbQuery(
    () => mostLikelyGameQuery(db, sessionId, matchId).get(),
    [mostLikelyGames],
    `${sessionId}:${matchId}`,
  );
  const [choice, setChoice] = useState<{ round: number; player: number }>();
  const [confirm, setConfirm] = useState<'end' | 'skip' | null>(null);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [saved, setSaved] = useState(false);
  const [withoutHistory, setWithoutHistory] = useState<MostLikelyGame>();
  const state = withoutHistory ?? row?.state;
  useMostLikelyEndOnline(
    db,
    sessionId,
    matchId,
    !history && state?.phase === 'finished' ? state : null,
  );
  if (!state || (history && state.phase !== 'finished'))
    return <NotFound message="Partida não encontrada." />;

  const summary = mostLikelySummary(state);
  const menu = () =>
    router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } });
  if (state.phase === 'finished')
    return (
      <>
        <ScrollView contentContainerStyle={styles.content}>
          {summary ? (
            <MostLikelyFullResult {...summary} />
          ) : (
            <Notice text="A partida terminou sem perguntas concluídas." />
          )}
          {!history && state.contributions.length > 0 && (
            <Card>
              <FieldLabel>Salvar perguntas no banco</FieldLabel>
              {state.contributions.map((text) => (
                <CheckboxRow
                  key={text}
                  label={text}
                  checked={selected.includes(text)}
                  onChange={(checked) => {
                    setSaved(false);
                    setSelected((old) =>
                      checked ? [...old, text] : old.filter((q) => q !== text),
                    );
                  }}
                />
              ))}
              <PrimaryButton
                label="Salvar selecionadas"
                icon={ACTION_ICONS.salvar}
                disabled={!selected.length || saved}
                onPress={() => {
                  saveMostLikelyQuestions(db, state, selected);
                  setSaved(true);
                }}
              />
              {saved && <Notice text="Perguntas salvas no banco." />}
            </Card>
          )}
        </ScrollView>
        {!history && (
          <ScreenFooter>
            <PrimaryButton
              label="Jogar de novo"
              icon={ACTION_ICONS.comecar}
              onPress={() =>
                router.replace({
                  pathname: '/sessao/[id]/quem-e-mais-provavel',
                  params: { id: String(sessionId) },
                })
              }
            />
            <PrimaryButton
              label="Voltar ao menu"
              variant="secondary"
              icon={ACTION_ICONS.voltarAoMenu}
              onPress={menu}
            />
          </ScreenFooter>
        )}
      </>
    );

  if (!row) return <NotFound message="Partida não encontrada." />;
  const view = telaMostLikely(state, row.hostId);
  if (!view) return <NotFound message="O host não faz parte desta partida." />;
  const roomMatches = room?.codigo === state.roomCode && room.hostId === row.hostId;
  const connected = roomMatches && room.conexao === 'conectada';
  const selectedPlayer = choice?.round === view.round ? choice.player : undefined;
  const send = (action: MostLikelyAction) =>
    receiveMostLikelyAction(
      db,
      sessionId,
      matchId,
      state.roomCode,
      row.hostId,
      mostLikelyMessage(view.id, action),
    );
  const writing = view.phase === 'writing';
  const control = (action: 'advance' | 'skip' | 'end') => {
    setConfirm(null);
    const next = controlMostLikely(db, sessionId, matchId, view.round, action);
    if (next?.phase === 'finished' && !next.results.length) {
      if (next.contributions.length) setWithoutHistory(next);
      else menu();
    }
  };
  return (
    <>
      <KeepAwake />
      <GameHeader endLabel="Encerrar partida" onEnd={() => setConfirm('end')} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!connected && (
          <Notice
            text={
              roomMatches
                ? 'Reconectando à sala…'
                : 'A sala original está indisponível. Encerre para ver as perguntas concluídas.'
            }
          />
        )}
        {writing ? (
          <MostLikelyWriting view={view} connected={connected} request={send} />
        ) : (
          <>
            <MostLikelyRound
              view={view}
              choice={selectedPlayer}
              onChoice={(player) => setChoice({ round: view.round, player })}
            />
            <MostLikelyQuestionDialog connected={connected} request={send} />
          </>
        )}
      </ScrollView>
      <ScreenFooter>
        {writing ? (
          <PrimaryButton
            label="Continuar sem esperar"
            icon="skip-next-outline"
            variant="secondary"
            disabled={!connected}
            onPress={() => setConfirm('skip')}
          />
        ) : view.phase === 'voting' ? (
          <>
            {!view.confirmed && (
              <PrimaryButton
                label="Confirmar voto"
                icon={ACTION_ICONS.confirmar}
                disabled={!connected || selectedPlayer === undefined}
                onPress={() => {
                  if (selectedPlayer !== undefined)
                    send({ kind: 'vote', round: view.round, choice: selectedPlayer });
                }}
              />
            )}
            <PrimaryButton
              label="Pular pergunta"
              icon="skip-next-outline"
              variant="secondary"
              disabled={!connected}
              onPress={() => setConfirm('skip')}
            />
          </>
        ) : (
          <PrimaryButton
            label={
              view.count && view.resultCount >= view.count ? 'Ver resultado' : 'Próxima pergunta'
            }
            icon="arrow-right-circle-outline"
            disabled={!connected}
            onPress={() => control('advance')}
          />
        )}
      </ScreenFooter>
      <ConfirmDialog
        visible={confirm !== null}
        tone={confirm === 'end' ? 'danger' : 'warning'}
        title={
          confirm === 'end'
            ? 'Encerrar partida?'
            : writing
              ? 'Continuar sem esperar?'
              : 'Pular pergunta?'
        }
        message={
          confirm === 'end'
            ? 'O resumo inclui somente as perguntas concluídas.'
            : writing
              ? 'O jogo segue com as perguntas já enviadas. Se não houver nenhuma, sorteia uma sugestão.'
              : 'Os votos desta pergunta serão descartados e ninguém ganha pontos.'
        }
        confirmLabel={confirm === 'end' ? 'Encerrar' : writing ? 'Continuar' : 'Pular'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) control(confirm);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { ...ScreenContent, gap: Spacing.three },
});
