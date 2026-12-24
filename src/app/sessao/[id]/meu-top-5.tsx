import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { GameHeader, scoreTimeline } from '@/components/game-header';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { KeepAwake } from '@/components/keep-awake';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { Top5Setup } from '@/components/meu-top-5-setup';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { Top5Clock, Top5Turn } from '@/components/online/top5-turn';
import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { useRoomAction } from '@/components/room-action';
import { ScreenFooter } from '@/components/screen-footer';
import { SetupScreen } from '@/components/setup-screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { applyMatchAction, matchByIdQuery, MatchReopenConflict } from '@/db/matches-repository';
import { advanceTop5, applyTop5Action, undoTop5End } from '@/db/meu-top-5-repository';
import { matches } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { competitorLabel, joinNames, type MatchState } from '@/domain/match';
import { isLastTop5Turn, pendingTop5Players, top5Players, type Top5Game } from '@/domain/meu-top-5';
import { jogadoresVinculados } from '@/domain/online/lobby';
import { top5View, type Top5PersonOf } from '@/domain/online/meu-top-5';
import type { PlayerId } from '@/domain/teams';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { usePlayerColors } from '@/hooks/use-player-colors';
import { useSessionRoom } from '@/hooks/use-session-room';
import { useTop5EndOnline, useTop5Expiry, useTop5PersonOf } from '@/hooks/use-top5-online';

/** Meu top 5 (docs/requisitos/jogos/meu-top-5.md): configurar, jogar e ver a colocação final. */
export default function MeuTop5Screen() {
  const { id, matchId } = useLocalSearchParams<{ id: string; matchId?: string }>();
  const sessionId = Number(id);
  const roomAction = useRoomAction(sessionId, true);
  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Meu top 5' }} />
      {matchId ? (
        <Partida key={matchId} sessionId={sessionId} matchId={Number(matchId)} />
      ) : (
        <SetupScreen footer={roomAction}>
          <Top5Setup
            sessionId={sessionId}
            onStarted={(matchId) => router.setParams({ matchId: String(matchId) })}
          />
        </SetupScreen>
      )}
    </ThemedView>
  );
}

function Partida({ sessionId, matchId }: { sessionId: number; matchId: number }) {
  const db = useDatabase();
  const row = useDbQuery(() => matchByIdQuery(db, matchId).get() ?? null, [matches], matchId);
  const state = row?.sessionId === sessionId ? row.state : undefined;
  const personOf = useTop5PersonOf(db, sessionId, state);
  useTop5Expiry(db, matchId, state);
  if (!state?.top5) return <NotFound message="Partida não encontrada." />;
  const props = { sessionId, matchId, state, game: state.top5, personOf };
  return (
    <>
      {state.status === 'finished' ? (
        <>
          <GameHeader consult={scoreTimeline(sessionId, matchId)} />
          <Fim {...props} />
        </>
      ) : (
        <>
          <KeepAwake />
          <Cabecalho sessionId={sessionId} matchId={matchId} />
          <Jogo {...props} />
        </>
      )}
    </>
  );
}

type FaseProps = {
  sessionId: number;
  matchId: number;
  state: MatchState;
  game: Top5Game;
  personOf: Top5PersonOf;
};

/** TOP-02 a TOP-04: o host joga, passa o celular para quem não tem aparelho e conduz as vezes. */
function Jogo({ sessionId, matchId, state, game, personOf }: FaseProps) {
  const db = useDatabase();
  const colors = usePlayerColors(sessionId);
  const room = useSessionRoom(sessionId);
  const bottomInset = useBottomInsetPadding();
  const { phase, turn } = game;
  const step = `${turn}:${phase.kind}`;
  // “Mostrar neste celular” vale só para a fase em que o host tocou.
  const [hereStep, setHereStep] = useState<string | null>(null);
  const [openFor, setOpenFor] = useState<string | null>(null);
  useHideSecret(() => setOpenFor(null));

  const here = hereStep === step;
  const linked = room ? jogadoresVinculados(room.lobby) : [];
  const local = top5Players(state).filter((id) => here || !linked.includes(id));
  const pending = pendingTop5Players(state);
  const hostId = room?.hostId;
  const player =
    hostId !== undefined && pending.includes(hostId)
      ? hostId
      : pending.find((id) => local.includes(id));
  const endsAt = phase.kind === 'guessing' ? phase.endsAt : null;
  const viewOf = (id: PlayerId) => top5View(matchId, state, id, personOf, 0);

  if (phase.kind === 'reveal' || phase.kind === 'skipped') {
    // Só o host usa este celular: ele vê os próprios acertos. Senão, a tela é do grupo.
    const hostPlays = hostId !== undefined && top5Players(state).includes(hostId);
    const viewer = hostPlays ? hostId : top5Players(state)[0];
    const view = viewer === undefined ? null : viewOf(viewer);
    const shared = local.length > 1 || !hostPlays;
    const last = isLastTop5Turn(game);
    return (
      <>
        <ScrollView contentContainerStyle={styles.content}>
          {view && <Top5Turn view={shared ? forGroup(view) : view} send={() => {}} />}
        </ScrollView>
        <ScreenFooter>
          <PrimaryButton
            label={last ? 'Ver resultado' : 'Próxima vez'}
            icon={last ? ACTION_ICONS.vitoria : 'arrow-right-circle-outline'}
            onPress={() => advanceTop5(db, matchId, turn)}
          />
        </ScreenFooter>
      </>
    );
  }

  if (player === undefined) {
    const total = top5Players(state).length;
    return (
      <ScrollView contentContainerStyle={[styles.grow, bottomInset]}>
        <RemoteWait
          title={
            phase.kind === 'writing' ? 'Cada um escreve os seus itens' : 'O grupo está jogando'
          }
          progress={`${total - pending.length} de ${total} já enviaram`}
          waitingFor={pending.map((id) => ({ name: personOf(id).nome, color: colors[id] }))}
          useThisPhoneLabel="Jogar neste celular"
          onUseThisPhone={() => setHereStep(step)}>
          {endsAt !== null && <Top5Clock key={endsAt} endsAt={endsAt} />}
        </RemoteWait>
      </ScrollView>
    );
  }

  const secretKey = `${step}:${player}`;
  const alone = player === hostId && local.length === 1;
  if (!alone && openFor !== secretKey) {
    return (
      <PassPhone
        own={player === hostId}
        fallback={linked.includes(player)}
        name={personOf(player).nome}
        color={colors[player]}
        note={
          phase.kind === 'writing' ? 'Para escrever os itens' : 'Só esta pessoa pode ver a tela'
        }
        onReveal={() => setOpenFor(secretKey)}
      />
    );
  }

  const view = viewOf(player);
  return (
    <KeyboardAvoidingScreen>
      <ScrollView
        contentContainerStyle={[styles.content, bottomInset]}
        keyboardShouldPersistTaps="handled">
        {!alone && (
          <ThemedText type="smallBold" themeColor="textSecondary">
            {personOf(player).nome}
          </ThemedText>
        )}
        {view && (
          <Top5Turn
            key={secretKey}
            view={view}
            endsAt={endsAt}
            send={(action) => {
              setOpenFor(null);
              applyTop5Action(db, matchId, player, turn, action);
            }}
          />
        )}
      </ScrollView>
    </KeyboardAvoidingScreen>
  );
}

/** Tela para o grupo todo: sem o palpite nem o "Sua vez" de uma pessoa só. */
function forGroup(view: NonNullable<ReturnType<typeof top5View>>) {
  return {
    ...view,
    mine: false,
    phase: view.phase.kind === 'reveal' ? { ...view.phase, guess: null, hits: null } : view.phase,
  };
}

/** Ícones do jogo em andamento: Encerrar antes da última vez (TOP-05.2) e evolução do placar. */
function Cabecalho({ sessionId, matchId }: { sessionId: number; matchId: number }) {
  const db = useDatabase();
  const [confirm, setConfirm] = useState(false);
  const end = (stopped: boolean) => {
    setConfirm(false);
    applyMatchAction(db, matchId, { type: 'finish', stopped });
  };
  return (
    <>
      <GameHeader onEnd={() => setConfirm(true)} consult={scoreTimeline(sessionId, matchId)} />
      <ConfirmDialog
        visible={confirm}
        title="Encerrar partida?"
        tone="danger"
        message="O resultado é calculado pelo placar atual."
        confirmLabel="Encerrar"
        onConfirm={() => end(false)}
        secondaryAction={{
          label: 'Encerrar sem vencedor',
          icon: ACTION_ICONS.semVencedor,
          variant: 'warning',
          onPress: () => end(true),
        }}
        onCancel={() => setConfirm(false)}
      />
    </>
  );
}

/** TOP-05.1: colocação final (RF-05.9), também nos aparelhos dos convidados. */
function Fim({ sessionId, matchId, state, personOf }: FaseProps) {
  const db = useDatabase();
  const [conflict, setConflict] = useState<number | null>(null);
  useTop5EndOnline(sessionId, matchId, state, personOf);
  const names = Object.fromEntries(
    state.score.competitors.map((key) => {
      const id = Number(key.slice(2));
      return [id, personOf(id).nome];
    }),
  );
  const winners = (state.result?.winners ?? []).map((key) => competitorLabel(key, names));
  const [first] = state.score.competitors;
  const view = top5View(matchId, state, Number(first.slice(2)), personOf, 0);
  const open = (params: { matchId?: string }) =>
    router.replace({
      pathname: '/sessao/[id]/meu-top-5',
      params: { id: String(sessionId), ...params },
    });
  const undo = () => {
    try {
      undoTop5End(db, matchId);
    } catch (error) {
      if (!(error instanceof MatchReopenConflict)) throw error;
      setConflict(error.activeMatchId);
    }
  };
  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <Notice
          tone="success"
          text={
            winners.length === 0
              ? 'Sem vencedor'
              : state.result?.draw
                ? `Empate: ${joinNames(winners)}`
                : `${winners[0]} venceu!`
          }
        />
        {view && <Top5Turn view={view} send={() => {}} />}
      </ScrollView>
      <ScreenFooter>
        <View style={styles.row}>
          <PrimaryButton
            label="Desfazer"
            variant="secondary"
            size="medium"
            icon={ACTION_ICONS.desfazer}
            style={styles.flex}
            disabled={!state.undo}
            onPress={undo}
          />
          <PrimaryButton
            label="Voltar ao menu"
            variant="secondary"
            size="medium"
            icon={ACTION_ICONS.voltarAoMenu}
            style={styles.flex}
            onPress={() => router.back()}
          />
        </View>
        <PrimaryButton label="Jogar de novo" icon={ACTION_ICONS.repetir} onPress={() => open({})} />
      </ScreenFooter>
      <ConfirmDialog
        visible={conflict !== null}
        title="Já há uma partida em andamento"
        message="O resultado desta partida foi mantido. Você pode continuar a partida em andamento."
        confirmLabel="Abrir partida em andamento"
        cancelLabel="Voltar ao resultado"
        onConfirm={() => {
          setConflict(null);
          open({ matchId: String(conflict) });
        }}
        onCancel={() => setConflict(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  grow: {
    flexGrow: 1,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
