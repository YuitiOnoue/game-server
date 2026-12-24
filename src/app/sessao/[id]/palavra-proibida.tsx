import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { GameHeader, scoreTimeline } from '@/components/game-header';
import { GroupWordCollection } from '@/components/group-word-entry';
import { KeepAwake } from '@/components/keep-awake';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { ForbiddenSetup } from '@/components/palavra-proibida-setup';
import { PassPhone } from '@/components/pass-phone';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { SetupScreen } from '@/components/setup-screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TimerReadout } from '@/components/timer-readout';
import { UndoDialog } from '@/components/undo-dialog';
import { ACTION_ICONS, UTILITY_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { applyMatchAction, matchByIdQuery, MatchReopenConflict } from '@/db/matches-repository';
import {
  addGroupWords,
  beginTurn,
  confirmTurn,
  correctWord,
  endTurn,
  markWord,
  pauseTurn,
} from '@/db/palavra-proibida-repository';
import { matches, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { joinNames, matchTurn, turnLabel, type MatchState, undoLabel } from '@/domain/match';
import {
  forbiddenTurnPoints,
  isFinalForbiddenTurn,
  needsGroupForbidden,
  type ForbiddenGame,
  type ForbiddenTurn,
  type WordOutcome,
} from '@/domain/palavra-proibida';
import { matchPlacement, ordinal } from '@/domain/placement';
import { currentRoundNumber, totals } from '@/domain/scoring';
import { teamName } from '@/domain/teams';
import { formatRemaining } from '@/domain/timer';
import { useTicker } from '@/hooks/use-app-lifecycle';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { usePlayerColors, usePlayerPalette } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';
import { useTimerAlert } from '@/hooks/use-timer-alert';

/** PRO-03.5: a mesa toda precisa perceber o fim do tempo. */
const TURN_ALERT = { vibrate: true, sound: true };

const NO_WORDS = 'Não há palavras com proibidas no dicionário.';

const pointsText = (points: number) => `${points} ${Math.abs(points) === 1 ? 'ponto' : 'pontos'}`;

/** Palavra proibida (docs/requisitos/jogos/palavra-proibida.md): configurar, descrever e conferir. */
export default function PalavraProibidaScreen() {
  const { id, matchId } = useLocalSearchParams<{ id: string; matchId?: string }>();
  const sessionId = Number(id);
  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Palavra proibida' }} />
      {matchId ? (
        <Partida key={matchId} sessionId={sessionId} matchId={Number(matchId)} />
      ) : (
        <SetupScreen>
          <ForbiddenSetup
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
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  // O tempo só corre sozinho depois de deslizar; ao reabrir a tela, a vez volta pausada (PRO-03.6).
  const [revealed, setRevealed] = useState(false);
  const [semPalavras, setSemPalavras] = useState(false);
  const [escrevendo, setEscrevendo] = useState(false);
  const colors = usePlayerColors(sessionId);

  const state = row?.state;
  const game = state?.proibida;
  if (!row || row.sessionId !== sessionId || !state || !game) {
    return <NotFound message="Partida não encontrada." />;
  }
  const names: Record<number, string> = { ...state.departed };
  for (const p of players) names[p.id] = p.name;

  if (state.status === 'finished') {
    return (
      <Fim
        sessionId={sessionId}
        matchId={matchId}
        state={state}
        // Desfazer o fim no meio de uma vez também volta pausado, sem mostrar a palavra.
        onUndo={() => setRevealed(false)}
      />
    );
  }
  const props = { sessionId, matchId, state, game, names };
  if (!game.turn) {
    const faltam = needsGroupForbidden(state);
    // PRO-01.8: as palavras dos outros times acabaram; o grupo escreve mais.
    if (faltam && escrevendo && game.config.groupWords !== undefined) {
      return (
        <GroupWordCollection
          withForbidden
          participants={state.turns.members
            .flat()
            .map((playerId) => ({ id: playerId, name: names[playerId] ?? '' }))}
          colors={colors}
          perPlayer={game.config.groupWords}
          previous={game.bank?.map((word) => word.text)}
          onDone={(words) => {
            addGroupWords(db, matchId, words);
            setEscrevendo(false);
          }}
          onCancel={() => setEscrevendo(false)}
        />
      );
    }
    if (faltam) return <PedirPalavras {...props} onWrite={() => setEscrevendo(true)} />;
    return (
      <Passar
        {...props}
        semPalavras={semPalavras}
        onReveal={() => {
          setRevealed(true);
          setSemPalavras(!beginTurn(db, matchId));
        }}
      />
    );
  }
  if (game.turn.over) return <Conferir {...props} turn={game.turn} />;
  return <Descrever {...props} turn={game.turn} autoStart={revealed} />;
}

type FaseProps = {
  sessionId: number;
  matchId: number;
  state: MatchState;
  game: ForbiddenGame;
  names: Record<number, string>;
};

function Placar({ state }: { state: MatchState }) {
  const theme = useTheme();
  const teamColor = usePlayerPalette();
  const finished = state.status === 'finished';
  const showPosition = finished && !state.result?.stopped;
  const sums = totals(state.score);
  const rows = finished
    ? matchPlacement(state)
    : state.score.competitors.map((key) => ({ key, position: 0 }));
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">
        {showPosition
          ? 'Colocação final'
          : finished
            ? 'Placar ao encerrar'
            : `Placar · Rodada ${currentRoundNumber(state.score)} de ${state.proibida?.config.rounds}`}
      </ThemedText>
      {rows.map(({ key, position }) => {
        const team = Number(key.slice(2));
        const name = `${showPosition ? `${ordinal(position)} ` : ''}${teamName(team)}`;
        return (
          <View
            key={key}
            accessible
            accessibilityLabel={`${name}: ${pointsText(sums[key])}`}
            style={styles.linha}>
            <PlayerColorMark color={teamColor(team)} />
            <ThemedText style={styles.flex}>{name}</ThemedText>
            <ThemedText type="subtitle">{sums[key]}</ThemedText>
          </View>
        );
      })}
    </View>
  );
}

/** Ícones do cabeçalho, com as confirmações (guia de interface, T4). */
function Topo({
  matchId,
  state,
  consult,
}: {
  matchId: number;
  state: MatchState;
  /** Fica de fora durante a vez, para não expor a palavra ao voltar da evolução. */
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
        undo={{ label: desfazer, disabled: !state.undo, onPress: () => setConfirmar('desfazer') }}
        onEnd={() => setConfirmar('encerrar')}
        consult={consult}
      />
      <UndoDialog
        visible={confirmar === 'desfazer'}
        label={desfazer}
        onConfirm={() => {
          setConfirmar(null);
          applyMatchAction(db, matchId, { type: 'undo' });
        }}
        onCancel={() => setConfirmar(null)}
      />
      <ConfirmDialog
        visible={confirmar === 'encerrar'}
        title="Encerrar partida?"
        tone="danger"
        message={
          state.proibida?.turn
            ? 'O resultado é calculado pelo placar atual, sem os pontos desta vez.'
            : 'O resultado é calculado pelo placar atual.'
        }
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

/** PRO-02: o celular vai para quem descreve; deslizar mostra a palavra e começa o tempo. */
function Passar({
  sessionId,
  matchId,
  state,
  names,
  semPalavras,
  onReveal,
}: FaseProps & { semPalavras: boolean; onReveal: () => void }) {
  const bottomInset = useBottomInsetPadding();
  const teamColor = usePlayerPalette();
  const holder = matchTurn(state);
  return (
    <>
      <KeepAwake />
      <Topo matchId={matchId} state={state} consult={scoreTimeline(sessionId, matchId)} />
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        <PassPhone
          key={state.turns.turnNumber}
          name={turnLabel(holder, names)}
          color={holder.team === null ? undefined : teamColor(holder.team)}
          note="Só você e os outros times podem ver a palavra. O tempo começa ao deslizar."
          onReveal={onReveal}
        />
        {semPalavras && (
          <ThemedText accessibilityRole="alert" themeColor="danger">
            {NO_WORDS}
          </ThemedText>
        )}
        <Placar state={state} />
      </ScrollView>
    </>
  );
}

/** PRO-01.8: sem palavras dos outros times para esta vez, o grupo escreve mais antes de seguir. */
function PedirPalavras({
  sessionId,
  matchId,
  state,
  onWrite,
}: FaseProps & { onWrite: () => void }) {
  const { team } = matchTurn(state);
  return (
    <>
      <KeepAwake />
      <Topo matchId={matchId} state={state} consult={scoreTimeline(sessionId, matchId)} />
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Acabaram as palavras{team === null ? '' : ` para o ${teamName(team)}`}
        </ThemedText>
        <ThemedText>
          Passe o celular para que cada um escreva palavras novas. As que já saíram não voltam.
        </ThemedText>
        <Placar state={state} />
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Nova rodada de palavras"
          icon={UTILITY_ICONS.palavras}
          onPress={onWrite}
        />
      </ScreenFooter>
    </>
  );
}

/** PRO-03: a palavra, as proibidas e o tempo correndo. Pausado, a palavra some. */
function Descrever({
  matchId,
  state,
  names,
  turn,
  autoStart,
}: FaseProps & { turn: ForbiddenTurn; autoStart: boolean }) {
  const db = useDatabase();
  const theme = useTheme();
  const fireAlert = useTimerAlert(TURN_ALERT);
  const [left, setLeft] = useState(turn.leftMs);
  // Enquanto corre, guarda quando acaba; pausado, `left` diz quanto falta.
  const [endsAt, setEndsAt] = useState<number | null>(() =>
    autoStart ? Date.now() + turn.leftMs : null,
  );
  const running = endsAt !== null;
  const remaining = () => (endsAt === null ? left : Math.max(0, endsAt - Date.now()));

  useTicker(running, () => {
    const now = remaining();
    setLeft(now);
    if (now > 0) return;
    setEndsAt(null);
    fireAlert();
    endTurn(db, matchId);
  });

  const pausar = () => {
    if (!running) return;
    const now = remaining();
    setLeft(now);
    setEndsAt(null);
    pauseTurn(db, matchId, now);
  };
  // PRO-03.6: minimizar o app ou sair da tela pausa e esconde a palavra.
  useHideSecret(pausar);

  const marcar = (outcome: WordOutcome) => markWord(db, matchId, outcome, remaining());
  const hits = turn.results.filter((r) => r.outcome === 'hit').length;

  return (
    <>
      <KeepAwake />
      {!running && <Topo matchId={matchId} state={state} />}
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          Vez de {turnLabel(matchTurn(state), names)} · {hits} {hits === 1 ? 'acerto' : 'acertos'}
        </ThemedText>
        <TimerReadout text={formatRemaining(left)} label="Tempo restante" />
        {running ? (
          <View style={[styles.card, styles.palavra, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="title" style={styles.center} accessibilityRole="header">
              {turn.word.text}
            </ThemedText>
            <ThemedText type="smallBold" themeColor="danger">
              Não pode falar:
            </ThemedText>
            {turn.word.forbidden.map((word) => (
              <ThemedText key={word} style={[styles.center, styles.proibida]}>
                {word}
              </ThemedText>
            ))}
          </View>
        ) : (
          <Notice text="Vez pausada. A palavra volta quando você continuar." />
        )}
        {running && (
          <PrimaryButton
            label="Pausar"
            icon="pause"
            variant="secondary"
            size="medium"
            onPress={pausar}
          />
        )}
      </ScrollView>
      <ScreenFooter>
        {running ? (
          <>
            <View style={styles.row}>
              <PrimaryButton
                label="Pular"
                icon="skip-next"
                variant="secondary"
                size="medium"
                style={styles.flex}
                onPress={() => marcar('skipped')}
              />
              <PrimaryButton
                label="Falou proibida"
                icon="message-off-outline"
                variant="danger"
                size="medium"
                style={styles.flex}
                onPress={() => marcar('foul')}
              />
            </View>
            <PrimaryButton
              label="Acertou"
              icon={ACTION_ICONS.confirmar}
              onPress={() => marcar('hit')}
            />
          </>
        ) : (
          <>
            <PrimaryButton
              label="Continuar"
              icon={ACTION_ICONS.comecar}
              onPress={() => setEndsAt(Date.now() + left)}
            />
          </>
        )}
      </ScreenFooter>
    </>
  );
}

/** PRO-04: o grupo confere as palavras da vez antes de os pontos entrarem. */
function Conferir({ sessionId, matchId, state, game, turn }: FaseProps & { turn: ForbiddenTurn }) {
  const db = useDatabase();
  const theme = useTheme();
  const { team } = matchTurn(state);
  const points = forbiddenTurnPoints(game);
  return (
    <>
      <KeepAwake />
      <Topo matchId={matchId} state={state} consult={scoreTimeline(sessionId, matchId)} />
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header">
          {turn.leftMs > 0 ? 'Acabaram as palavras!' : 'Tempo esgotado!'}
        </ThemedText>
        <Notice
          tone="success"
          text={`${team === null ? '' : `${teamName(team)}: `}${pointsText(points)} nesta vez`}
        />
        <ThemedText type="small" themeColor="textSecondary">
          Confira as palavras e corrija o que for preciso.
        </ThemedText>
        {turn.results.map((result, index) => (
          <View key={index} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <SegmentedControl<WordOutcome>
              label={result.text}
              accessibilityLabel={result.text}
              options={[
                { value: 'hit', label: 'Acertou' },
                { value: 'skipped', label: 'Pulou' },
                { value: 'foul', label: 'Proibida' },
              ]}
              value={result.outcome}
              onChange={(outcome) => correctWord(db, matchId, index, outcome)}
            />
          </View>
        ))}
        <Placar state={state} />
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label={
            isFinalForbiddenTurn(state) ? 'Confirmar e ver o resultado' : 'Confirmar e passar a vez'
          }
          icon="arrow-right-circle-outline"
          onPress={() => confirmTurn(db, matchId)}
        />
      </ScreenFooter>
    </>
  );
}

/** PRO-05: resultado e colocação final (RF-05.9). */
function Fim({
  sessionId,
  matchId,
  state,
  onUndo,
}: {
  sessionId: number;
  matchId: number;
  state: MatchState;
  onUndo: () => void;
}) {
  const db = useDatabase();
  const [conflito, setConflito] = useState<number | null>(null);
  const winners = (state.result?.winners ?? []).map((key) => teamName(Number(key.slice(2))));
  const abrir = (params: { matchId?: string }) =>
    router.replace({
      pathname: '/sessao/[id]/palavra-proibida',
      params: { id: String(sessionId), ...params },
    });
  const desfazer = () => {
    try {
      onUndo();
      applyMatchAction(db, matchId, { type: 'undo' });
    } catch (error) {
      if (!(error instanceof MatchReopenConflict)) throw error;
      setConflito(error.activeMatchId);
    }
  };
  return (
    <>
      <GameHeader consult={scoreTimeline(sessionId, matchId)} />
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
        <Placar state={state} />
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
            onPress={desfazer}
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
        <PrimaryButton
          label="Jogar de novo"
          icon={ACTION_ICONS.repetir}
          onPress={() => abrir({})}
        />
      </ScreenFooter>
      <ConfirmDialog
        visible={conflito !== null}
        title="Já há uma partida em andamento"
        message="O resultado desta partida foi mantido. Você pode continuar a partida em andamento."
        confirmLabel="Abrir partida em andamento"
        cancelLabel="Voltar ao resultado"
        onConfirm={() => {
          setConflito(null);
          abrir({ matchId: String(conflito) });
        }}
        onCancel={() => setConflito(null)}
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
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  palavra: {
    alignItems: 'center',
    paddingVertical: Spacing.four,
  },
  proibida: {
    fontSize: 22,
    lineHeight: 30,
  },
  center: {
    textAlign: 'center',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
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
