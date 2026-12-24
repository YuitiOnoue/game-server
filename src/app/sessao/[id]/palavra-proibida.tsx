import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { GameHeader, scoreTimeline } from '@/components/game-header';
import { KeepAwake } from '@/components/keep-awake';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { ProibidaPalavras } from '@/components/online/proibida-palavras';
import {
  ForbiddenScore,
  ForbiddenWordCard,
  hitsText,
  OUTCOME_LABELS,
  pointsText,
  ProibidaTurn,
  resultText,
  useTurnAlert,
} from '@/components/online/proibida-turn';
import { ForbiddenSetup } from '@/components/palavra-proibida-setup';
import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { useRoomAction } from '@/components/room-action';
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
  confirmTurn,
  correctWord,
  lastForbiddenOneDevice,
} from '@/db/palavra-proibida-repository';
import { matches } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { matchTurn, turnLabel, type MatchState, undoLabel } from '@/domain/match';
import { telaProibidaHost } from '@/domain/online/palavra-proibida';
import {
  forbiddenTurnPoints,
  isFinalForbiddenTurn,
  needsGroupForbidden,
  type ForbiddenGame,
  type ForbiddenTurn,
  type WordOutcome,
} from '@/domain/palavra-proibida';
import { matchPlacement } from '@/domain/placement';
import { currentRoundNumber, totals } from '@/domain/scoring';
import { teamName } from '@/domain/teams';
import { formatRemaining } from '@/domain/timer';
import { useTicker } from '@/hooks/use-app-lifecycle';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { usePlayerColors, usePlayerPalette } from '@/hooks/use-player-colors';
import {
  useNomesProibida,
  useProibidaFimOnline,
  useProibidaSala,
  useRelogioProibida,
} from '@/hooks/use-proibida-online';
import { useTheme } from '@/hooks/use-theme';
import {
  comecarVez,
  continuarVez,
  jogarProibida,
  marcarPalavra,
  pausarVez,
} from '@/utils/vez-proibida';

const NO_WORDS = 'Não há palavras com proibidas no dicionário.';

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
        <Configurar sessionId={sessionId} />
      )}
    </ThemedView>
  );
}

/** "Jogar de novo" mantém a Partida offline ou online (RF-14.16). */
function Configurar({ sessionId }: { sessionId: number }) {
  const db = useDatabase();
  const oneDevice = lastForbiddenOneDevice(db, sessionId);
  return (
    <SetupScreen footer={useRoomAction(sessionId, !oneDevice)}>
      <ForbiddenSetup
        oneDevice={oneDevice}
        sessionId={sessionId}
        onStarted={(matchId) => router.setParams({ matchId: String(matchId) })}
      />
    </SetupScreen>
  );
}

function Partida({ sessionId, matchId }: { sessionId: number; matchId: number }) {
  const db = useDatabase();
  const row = useDbQuery(() => matchByIdQuery(db, matchId).get() ?? null, [matches], matchId);
  const [semPalavras, setSemPalavras] = useState(false);
  const [escrevendo, setEscrevendo] = useState(false);
  /** Vez que o host trouxe para este celular, mesmo com quem descreve conectado (PRO-06.6). */
  const [vezAqui, setVezAqui] = useState<number | null>(null);
  const colors = usePlayerColors(sessionId);
  const state = row?.sessionId === sessionId ? row.state : undefined;
  const sala = useProibidaSala(sessionId, !!state?.proibida?.oneDevice);
  const names = useNomesProibida(db, sessionId, state);
  const turno = state?.status === 'playing' ? state.proibida?.turn : null;
  useTurnAlert(!!turno && !turno.over, !!turno?.over && turno.leftMs === 0);

  const game = state?.proibida;
  if (!state || !game) return <NotFound message="Partida não encontrada." />;

  if (state.status === 'finished') {
    return <Fim sessionId={sessionId} matchId={matchId} state={state} names={names} />;
  }
  const { player } = matchTurn(state);
  const { turnNumber } = state.turns;
  const conectado = player !== null && !!sala?.conectados.includes(player);
  // Tem aparelho na sala, mas a vez é neste celular: ele caiu, ou o host a trouxe para cá.
  const fallback = player !== null && !!sala?.vinculados.includes(player);
  const props = { sessionId, matchId, state, game, names };
  if (game.turn?.over) return <Conferir {...props} turn={game.turn} />;
  if (!game.turn && needsGroupForbidden(state)) {
    // PRO-01.8: as palavras dos outros times acabaram; o grupo escreve mais.
    if (escrevendo && game.config.groupWords !== undefined) {
      return (
        <ProibidaPalavras
          sessionId={sessionId}
          usarSala={sala !== null}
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
    return <PedirPalavras {...props} online={sala !== null} onWrite={() => setEscrevendo(true)} />;
  }
  // PRO-06: quem descreve está com o próprio aparelho, e este celular é só do host.
  if (sala && conectado && vezAqui !== turnNumber) {
    return (
      <VezRemota
        {...props}
        hostId={sala.hostId}
        onMostrarAqui={() => {
          pausarVez(db, matchId);
          setVezAqui(turnNumber);
        }}
      />
    );
  }
  if (game.turn) {
    return (
      <Descrever
        {...props}
        turn={game.turn}
        fallback={fallback}
        onContinuar={() => setVezAqui(turnNumber)}
      />
    );
  }
  return (
    <Passar
      {...props}
      semPalavras={semPalavras}
      own={player !== null && player === sala?.hostId}
      fallback={fallback}
      onReveal={() => {
        setVezAqui(turnNumber);
        setSemPalavras(!comecarVez(db, matchId, false));
      }}
    />
  );
}

type FaseProps = {
  sessionId: number;
  matchId: number;
  state: MatchState;
  game: ForbiddenGame;
  names: Record<number, string>;
};

function Placar({ state }: { state: MatchState }) {
  const finished = state.status === 'finished';
  const showPosition = finished && !state.result?.stopped;
  const sums = totals(state.score);
  const rows = finished
    ? matchPlacement(state)
    : state.score.competitors.map((key) => ({ key, position: 0 }));
  return (
    <ForbiddenScore
      title={
        showPosition
          ? 'Colocação final'
          : finished
            ? 'Placar ao encerrar'
            : `Placar · Rodada ${currentRoundNumber(state.score)} de ${state.proibida?.config.rounds}`
      }
      rows={rows.map(({ key, position }) => ({
        team: Number(key.slice(2)),
        points: sums[key],
        ...(showPosition && { position }),
      }))}
    />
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
  own,
  fallback,
  onReveal,
}: FaseProps & {
  semPalavras: boolean;
  /** Com a sala online: a vez é do host, ou de alguém cujo aparelho caiu. */
  own: boolean;
  fallback: boolean;
  onReveal: () => void;
}) {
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
          own={own}
          fallback={fallback}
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
  online,
  onWrite,
}: FaseProps & { online: boolean; onWrite: () => void }) {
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
          {online
            ? 'Cada um escreve palavras novas no próprio celular.'
            : 'Passe o celular para que cada um escreva palavras novas.'}{' '}
          As que já saíram não voltam.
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

/**
 * PRO-06: quem descreve joga no próprio aparelho. O host vê o mesmo que veria no dele: a palavra,
 * se é de outro time, ou só o tempo e o placar.
 */
function VezRemota({
  sessionId,
  matchId,
  state,
  names,
  hostId,
  onMostrarAqui,
}: FaseProps & { hostId: number; onMostrarAqui: () => void }) {
  const db = useDatabase();
  const relogio = useRelogioProibida();
  const acabaEm = relogio?.matchId === matchId ? relogio.acabaEm : null;
  const tela = telaProibidaHost(matchId, state, hostId, names, acabaEm, 0);
  const emVez = state.proibida?.turn != null;
  const correndo = acabaEm !== null;
  // PRO-03.6: sair da tela também para o tempo.
  useHideSecret(() => pausarVez(db, matchId));
  return (
    <>
      <KeepAwake />
      {!correndo && (
        <Topo
          matchId={matchId}
          state={state}
          consult={emVez ? undefined : scoreTimeline(sessionId, matchId)}
        />
      )}
      <ScrollView contentContainerStyle={styles.content}>
        {tela && (
          <ProibidaTurn
            tela={tela}
            acabaEm={acabaEm}
            jogar={(jogada) => jogarProibida(db, matchId, hostId, tela.vez, jogada)}
          />
        )}
      </ScrollView>
      <ScreenFooter>
        <View style={styles.row}>
          {emVez && (
            <PrimaryButton
              label={correndo ? 'Pausar' : 'Continuar'}
              icon={correndo ? 'pause' : ACTION_ICONS.comecar}
              variant="secondary"
              size="medium"
              style={styles.flex}
              onPress={() => (correndo ? pausarVez(db, matchId) : continuarVez(db, matchId, true))}
            />
          )}
          {!correndo && (
            <PrimaryButton
              label="Jogar neste celular"
              icon={ACTION_ICONS.mostrarNesteCelular}
              variant="secondary"
              size="medium"
              style={styles.flex}
              onPress={onMostrarAqui}
            />
          )}
        </View>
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
  fallback,
  onContinuar,
}: FaseProps & { turn: ForbiddenTurn; fallback: boolean; onContinuar: () => void }) {
  const db = useDatabase();
  const relogio = useRelogioProibida();
  // Quem descreve caiu: a raiz do app para o tempo, e a palavra não aparece nem por um instante.
  const acabaEm = relogio?.matchId === matchId && !relogio.remoto ? relogio.acabaEm : null;
  const running = acabaEm !== null;
  const [now, setNow] = useState(() => Date.now());
  const left = acabaEm === null ? turn.leftMs : Math.min(turn.leftMs, Math.max(0, acabaEm - now));
  useTicker(running, () => setNow(Date.now()));

  const pausar = () => pausarVez(db, matchId);
  // PRO-03.6: minimizar o app ou sair da tela pausa e esconde a palavra.
  useHideSecret(pausar);

  const marcar = (outcome: WordOutcome) => marcarPalavra(db, matchId, outcome);
  const hits = turn.results.filter((r) => r.outcome === 'hit').length;

  return (
    <>
      <KeepAwake />
      {!running && <Topo matchId={matchId} state={state} />}
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          Vez de {turnLabel(matchTurn(state), names)} · {hitsText(hits)}
        </ThemedText>
        <TimerReadout text={formatRemaining(left)} label="Tempo restante" />
        {running ? (
          <ForbiddenWordCard word={turn.word} />
        ) : (
          <Notice
            text={
              fallback
                ? 'Vez pausada. Vire o celular para quem descreve antes de continuar.'
                : 'Vez pausada. A palavra volta quando você continuar.'
            }
          />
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
              onPress={() => {
                onContinuar();
                continuarVez(db, matchId, false);
              }}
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
                { value: 'hit', label: OUTCOME_LABELS.hit },
                { value: 'skipped', label: OUTCOME_LABELS.skipped },
                { value: 'foul', label: OUTCOME_LABELS.foul },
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
  names,
}: {
  sessionId: number;
  matchId: number;
  state: MatchState;
  names: Record<number, string>;
}) {
  const db = useDatabase();
  useProibidaFimOnline(sessionId, matchId, state, names);
  const [conflito, setConflito] = useState<number | null>(null);
  const winners = (state.result?.winners ?? []).map((key) => teamName(Number(key.slice(2))));
  const abrir = (params: { matchId?: string }) =>
    router.replace({
      pathname: '/sessao/[id]/palavra-proibida',
      params: { id: String(sessionId), ...params },
    });
  const desfazer = () => {
    try {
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
        <Notice tone="success" text={resultText(winners, state.result?.draw === true)} />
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
            onPress={() =>
              router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } })
            }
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
  center: {
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
