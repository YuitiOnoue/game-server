import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CountdownTimer } from '@/components/countdown-timer';
import { useDatabase } from '@/components/database-provider';
import { scoreTimeline } from '@/components/game-header';
import { KeepAwake } from '@/components/keep-awake';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { MatchEnd } from '@/components/match-end';
import { MatchHeader } from '@/components/match-header';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { useTurnAlert } from '@/components/online/proibida-turn';
import {
  quemParou,
  respostaTexto,
  StopCampos,
  StopPlacar,
} from '@/components/online/stop-convidado';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { useRoomAction } from '@/components/room-action';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { SetupScreen } from '@/components/setup-screen';
import { StopSetup } from '@/components/stop-setup';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { applyMatchAction, matchByIdQuery } from '@/db/matches-repository';
import { matches, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import {
  closeLetterRound,
  drawLetter,
  goToCategory,
  lastStopOneDevice,
  markAnswer,
  saveAnswers,
  saveLetterTime,
  startScoring,
  undoStop,
} from '@/db/stop-repository';
import { useDbQuery } from '@/db/use-db-query';
import { competitorLabel, type MatchState } from '@/domain/match';
import { respostaConferida } from '@/domain/online/stop';
import { matchPlacement } from '@/domain/placement';
import { currentRoundNumber } from '@/domain/scoring';
import {
  asksForAnotherStopRound,
  isFinalStopRound,
  STOP_MARKS,
  stopMark,
  stopMoment,
  stopPlayers,
  stopRoundPoints,
  stopSoundOn,
  type StopGame,
  type StopMark,
  type StopRound,
} from '@/domain/stop';
import { useOnLeave } from '@/hooks/use-app-lifecycle';
import { usePlayerColors, type PlayerColorMap } from '@/hooks/use-player-colors';
import { useScoreColors } from '@/hooks/use-score-colors';
import {
  aparelhosDoStop,
  useStopExpiry,
  useStopFimOnline,
  useStopSala,
} from '@/hooks/use-stop-online';
import { useTheme } from '@/hooks/use-theme';

const pointsText = (points: number) => `${points} ${points === 1 ? 'ponto' : 'pontos'}`;

/** Stop (docs/requisitos/jogos/stop.md): configurar, sortear a letra, escrever e conferir. */
export default function StopScreen() {
  const { id, matchId } = useLocalSearchParams<{ id: string; matchId?: string }>();
  const sessionId = Number(id);
  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Stop' }} />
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
  const oneDevice = lastStopOneDevice(db, sessionId);
  return (
    <SetupScreen footer={useRoomAction(sessionId, !oneDevice)}>
      <StopSetup
        oneDevice={oneDevice}
        sessionId={sessionId}
        onStarted={(matchId) => router.setParams({ matchId: String(matchId) })}
      />
    </SetupScreen>
  );
}

type FaseProps = {
  sessionId: number;
  matchId: number;
  state: MatchState;
  game: StopGame;
  names: Record<number, string>;
  colors: PlayerColorMap;
  /** Host da sala do jogo; `null` com tudo num celular só. */
  hostId: number | null;
};

function Partida({ sessionId, matchId }: { sessionId: number; matchId: number }) {
  const db = useDatabase();
  const row = useDbQuery(() => matchByIdQuery(db, matchId).get() ?? null, [matches], matchId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const colors = usePlayerColors(sessionId);
  // O tempo corre sozinho ao sortear a letra; ao reabrir a tela, volta parado (STP-02.4).
  const [drawn, setDrawn] = useState(false);

  const state = row?.sessionId === sessionId ? row.state : undefined;
  const game = state?.stop;
  const sala = useStopSala(sessionId, !!game?.oneDevice);
  useStopExpiry(db, sessionId, matchId, state);
  // STP-05.4: na rodada online, o aviso toca em todos os aparelhos quando a escrita acaba.
  const online = state?.status === 'playing' && game?.round?.answers ? game.round : null;
  useTurnAlert(online?.phase === 'writing', online?.phase === 'scoring', {
    vibrate: true,
    sound: !game || stopSoundOn(game.config),
  });
  if (!state || !game) {
    return <NotFound message="Partida não encontrada." />;
  }
  const names: Record<number, string> = { ...state.departed };
  for (const p of players) names[p.id] = p.name;
  const hostId = sala?.hostId ?? null;
  const props = { sessionId, matchId, state, game, names, colors, hostId };
  const sortear = () => {
    setDrawn(true);
    drawLetter(db, matchId, Math.random, sala ? { now: Date.now() } : undefined);
  };

  return (
    <>
      {state.status === 'playing' && <KeepAwake />}
      {state.status === 'finished' ? (
        // Desfazer o fim no meio da escrita volta com o tempo parado, como ao reabrir a tela.
        <Fim {...props} onUndo={() => setDrawn(false)} />
      ) : !game.round ? (
        <Sortear {...props} onDraw={sortear} />
      ) : game.round.phase === 'writing' && game.round.answers ? (
        <EscreverOnline
          key={stopMoment(matchId, state)}
          {...props}
          round={game.round}
          onDraw={sortear}
        />
      ) : game.round.phase === 'writing' ? (
        <Escrever {...props} round={game.round} autoStart={drawn} onDraw={sortear} />
      ) : (
        <Conferir {...props} round={game.round} />
      )}
    </>
  );
}

function Placar({ state, names, colors }: FaseProps) {
  const scoreColors = useScoreColors(colors, state.score.competitors);
  const finished = state.status === 'finished';
  const showPosition = finished && !state.result?.stopped;
  return (
    <StopPlacar
      titulo={showPosition ? 'Colocação final' : finished ? 'Placar ao encerrar' : 'Placar'}
      linhas={matchPlacement(state).map(({ key, position, departed, total }) => ({
        nome: `${competitorLabel(key, names)}${departed ? ' (saiu)' : ''}`,
        cor: scoreColors[key],
        pontos: total,
        ...(showPosition && { posicao: position }),
      }))}
    />
  );
}

/** Ícones do cabeçalho, com as confirmações (guia de interface, T4). */
function Topo({ sessionId, matchId, state }: FaseProps) {
  const db = useDatabase();
  return (
    <MatchHeader
      matchId={matchId}
      state={state}
      lost={state.stop?.round ? 'os pontos desta rodada' : undefined}
      onUndo={() => undoStop(db, matchId)}
      consult={scoreTimeline(sessionId, matchId)}
    />
  );
}

const rodada = (state: MatchState, game: StopGame) =>
  `Rodada ${currentRoundNumber(state.score)}${game.config.rounds === null ? '' : ` de ${game.config.rounds}`}`;

/** STP-02.1 e STP-01.7: entre as rodadas, o placar e o sorteio da letra ou "Mais uma rodada?". */
function Sortear({ onDraw, ...props }: FaseProps & { onDraw: () => void }) {
  const { matchId, state, game, hostId } = props;
  const db = useDatabase();
  const asks = asksForAnotherStopRound(state);
  return (
    <>
      <Topo {...props} />
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header">
          {asks ? 'Mais uma rodada?' : rodada(state, game)}
        </ThemedText>
        <ThemedText>
          {asks
            ? `Se continuar, a letra sai na hora${game.config.seconds === null ? '.' : ' e o tempo já começa.'}`
            : `${hostId === null ? 'Cada um prepara no papel' : 'Cada um escreve no próprio celular'}: ${game.config.categories.join(', ')}. O tempo começa com a letra.`}
        </ThemedText>
        <Placar {...props} />
        {game.used.length > 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            Letras que já saíram: {game.used.join(', ')}
          </ThemedText>
        )}
      </ScrollView>
      <ScreenFooter>
        {asks && (
          <PrimaryButton
            label="Encerrar e ver o resultado"
            icon={ACTION_ICONS.encerrar}
            variant="danger"
            size="medium"
            onPress={() => applyMatchAction(db, matchId, { type: 'finish' })}
          />
        )}
        <PrimaryButton
          label={asks ? 'Mais uma rodada' : 'Sortear letra'}
          icon="alphabetical-variant"
          onPress={onDraw}
        />
      </ScreenFooter>
    </>
  );
}

/** STP-02: a letra em tamanho grande, as categorias e o tempo. */
function Escrever({
  round,
  autoStart,
  onDraw,
  ...props
}: FaseProps & { round: StopRound; autoStart: boolean; onDraw: () => void }) {
  const { matchId, state, game } = props;
  const db = useDatabase();
  const theme = useTheme();
  return (
    <>
      <Topo {...props} />
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {rodada(state, game)} · Letra
        </ThemedText>
        <ThemedText
          accessibilityRole="header"
          accessibilityLabel={`Letra ${round.letter}`}
          accessibilityLiveRegion="polite"
          style={[styles.letra, { color: theme.accent }]}>
          {round.letter}
        </ThemedText>
        <ThemedText style={styles.center}>{game.config.categories.join(' · ')}</ThemedText>
        {game.config.seconds !== null && (
          <CountdownTimer
            key={`${round.letter}-${game.used.length}`}
            seconds={game.config.seconds}
            // STP-02.2: a mesa toda precisa perceber o fim do tempo.
            alert={{ vibrate: true, sound: stopSoundOn(game.config) }}
            autoStart={autoStart}
            // "Stop!" é a ação principal da tela (STP-02.5).
            buttonVariant="secondary"
            savedLeftMs={round.leftMs}
            onSave={(leftMs) => saveLetterTime(db, matchId, round.letter, leftMs)}
          />
        )}
        <PrimaryButton
          label="Sortear outra letra"
          icon={ACTION_ICONS.repetir}
          variant="secondary"
          size="medium"
          onPress={onDraw}
        />
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Stop!"
          icon="hand-back-left-outline"
          onPress={() => startScoring(db, matchId)}
        />
      </ScreenFooter>
    </>
  );
}

/** STP-05.2: o host escreve no próprio celular, como os convidados. Sem sala, só vê a letra. */
function EscreverOnline({
  round,
  onDraw,
  ...props
}: FaseProps & { round: StopRound; onDraw: () => void }) {
  const { sessionId, matchId, state, game, hostId } = props;
  const db = useDatabase();
  const { categories } = game.config;
  const escreve = hostId !== null && stopPlayers(state).includes(hostId);
  const momento = stopMoment(matchId, state);
  const [respostas, setRespostas] = useState(
    () => (hostId !== null && round.answers?.[hostId]) || categories.map(() => ''),
  );
  const [restanteMs] = useState(() =>
    round.endsAt == null ? null : Math.max(0, round.endsAt - Date.now()),
  );
  const guardar = () => {
    if (escreve) saveAnswers(db, matchId, momento, hostId, respostas, true);
  };
  // Ao sair da tela ou quando alguém toca em "Stop!", valem as respostas que estão aqui.
  useOnLeave(guardar);
  return (
    <KeyboardAvoidingScreen>
      <Topo {...props} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <StopCampos
          letra={round.letter}
          legenda={rodada(state, game)}
          categorias={escreve ? categories : []}
          respostas={respostas}
          mudar={setRespostas}
          guardar={guardar}
          restanteMs={restanteMs}
        />
        {!escreve && <ThemedText style={styles.center}>{categories.join(' · ')}</ThemedText>}
        <PrimaryButton
          label="Sortear outra letra"
          icon={ACTION_ICONS.repetir}
          variant="secondary"
          size="medium"
          onPress={onDraw}
        />
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Stop!"
          icon="hand-back-left-outline"
          onPress={() =>
            startScoring(
              db,
              matchId,
              hostId === null ? undefined : { devices: aparelhosDoStop(sessionId), by: hostId },
            )
          }
        />
      </ScreenFooter>
    </KeyboardAvoidingScreen>
  );
}

/** STP-03: uma categoria por vez, com os pontos de cada jogador. */
function Conferir({ round, ...props }: FaseProps & { round: StopRound }) {
  const { matchId, state, game, names, colors, hostId } = props;
  const db = useDatabase();
  const theme = useTheme();
  const index = round.category;
  const { categories } = game.config;
  const last = index === categories.length - 1;
  // O host tocou em "Voltar" antes do "Stop!": valem as respostas que ele já tinha guardado.
  const falta = hostId !== null && !!round.pending?.includes(hostId);
  useEffect(() => {
    if (!falta || hostId === null) return;
    const respostas = round.answers?.[hostId] ?? round.marks.map(() => '');
    saveAnswers(db, matchId, stopMoment(matchId, state), hostId, respostas, true);
  }, [db, falta, hostId, matchId, round, state]);
  return (
    <>
      <Topo {...props} />
      <ScrollView key={index} contentContainerStyle={styles.content}>
        <ThemedText type="small" themeColor="textSecondary">
          Categoria {index + 1} de {categories.length}
        </ThemedText>
        <ThemedText type="subtitle" accessibilityRole="header">
          {categories[index]} com {round.letter}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          10 pontos se for única, 5 se for repetida e 0 se estiver em branco ou errada.
          {round.answers &&
            ' O app sugere os pontos do que foi escrito nos celulares; corrija aqui.'}
        </ThemedText>
        {round.stoppedBy !== undefined && (
          <Notice text={quemParou(round.stoppedBy === null ? null : names[round.stoppedBy])} />
        )}
        {stopPlayers(state).map((id) => (
          <View key={id} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <View style={styles.linha}>
              <PlayerColorMark color={colors[id]} />
              <ThemedText type="smallBold" style={styles.flex}>
                {names[id]}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {stopRoundPoints(round, id)} na rodada
              </ThemedText>
            </View>
            {round.answers && (
              <ThemedText>{respostaTexto(respostaConferida(state, id))}</ThemedText>
            )}
            <SegmentedControl<StopMark>
              accessibilityLabel={`Pontos de ${names[id]}`}
              options={STOP_MARKS.map((mark) => ({
                value: mark,
                label: String(mark),
                accessibilityLabel: `${names[id]}: ${pointsText(mark)}`,
              }))}
              value={stopMark(round, index, id)}
              onChange={(mark) => markAnswer(db, matchId, index, id, mark)}
            />
          </View>
        ))}
        {index > 0 && (
          <PrimaryButton
            label="Categoria anterior"
            icon="arrow-left-circle-outline"
            variant="secondary"
            size="medium"
            onPress={() => goToCategory(db, matchId, index - 1)}
          />
        )}
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label={
            !last
              ? 'Próxima categoria'
              : isFinalStopRound(state)
                ? 'Fechar rodada e ver o resultado'
                : 'Fechar rodada'
          }
          icon={last ? 'check-circle-outline' : 'arrow-right-circle-outline'}
          onPress={() =>
            last ? closeLetterRound(db, matchId) : goToCategory(db, matchId, index + 1)
          }
        />
      </ScreenFooter>
    </>
  );
}

/** STP-04: resultado e colocação final (RF-05.9). */
function Fim({ onUndo, ...props }: FaseProps & { onUndo: () => void }) {
  const { sessionId, matchId, state, names } = props;
  const db = useDatabase();
  useStopFimOnline(sessionId, matchId, state);
  return (
    <MatchEnd
      sessionId={sessionId}
      matchId={matchId}
      pathname="/sessao/[id]/stop"
      state={state}
      names={names}
      onUndo={() => {
        onUndo();
        undoStop(db, matchId);
      }}>
      <Placar {...props} />
    </MatchEnd>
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
  letra: {
    textAlign: 'center',
    fontSize: 140,
    lineHeight: 160,
    fontWeight: 'bold',
  },
  center: {
    textAlign: 'center',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
