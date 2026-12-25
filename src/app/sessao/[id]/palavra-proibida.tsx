import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { scoreTimeline } from '@/components/game-header';
import { KeepAwake } from '@/components/keep-awake';
import { MatchEnd } from '@/components/match-end';
import { MatchHeader } from '@/components/match-header';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { ProibidaPalavras } from '@/components/online/proibida-palavras';
import {
  ForbiddenScore,
  ForbiddenWordCard,
  HeldWordCard,
  hitsText,
  OUTCOME_LABELS,
  pointsText,
  ProibidaTurn,
  roundText,
  turnOverText,
  useTurnAlert,
  WhoGuessed,
} from '@/components/online/proibida-turn';
import { ForbiddenSetup } from '@/components/palavra-proibida-setup';
import { InlinePlayerName } from '@/components/player-color-mark';
import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { useRoomAction } from '@/components/room-action';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { SetupScreen } from '@/components/setup-screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TimerReadout } from '@/components/timer-readout';
import { ACTION_ICONS, UTILITY_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { applyMatchAction, matchByIdQuery } from '@/db/matches-repository';
import {
  addGroupWords,
  confirmTurn,
  correctWord,
  lastForbiddenOneDevice,
} from '@/db/palavra-proibida-repository';
import { matches } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { competitorLabel, matchTurn, turnLabel, type MatchState } from '@/domain/match';
import { telaProibidaHost } from '@/domain/online/palavra-proibida';
import {
  FORBIDDEN_GAME_NAME,
  forbiddenAlert,
  forbiddenGuessers,
  forbiddenTurnPoints,
  isFinalForbiddenTurn,
  isSolo,
  MIME_GAME_NAME,
  missingGuesser,
  needsGroupForbidden,
  othersSeeWord,
  type ForbiddenGame,
  type ForbiddenTurn,
  type WordOutcome,
} from '@/domain/palavra-proibida';
import { matchPlacement } from '@/domain/placement';
import { currentRoundNumber, totals } from '@/domain/scoring';
import { teamName } from '@/domain/teams';
import { formatRemaining } from '@/domain/timer';
import { turnPlayers } from '@/domain/turns';
import { useTicker } from '@/hooks/use-app-lifecycle';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { usePlayerColors, usePlayerColorSlots, usePlayerPalette } from '@/hooks/use-player-colors';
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

const noWords = ({ config }: ForbiddenGame) =>
  config.mime ? 'Não há palavras no dicionário.' : 'Não há palavras com proibidas no dicionário.';

/** Palavra proibida (docs/requisitos/jogos/palavra-proibida.md): configurar, descrever e conferir. */
export default function PalavraProibidaScreen() {
  return <Jogo mime={false} />;
}

/** Mímica (docs/requisitos/jogos/mimica.md): as mesmas telas, sem palavras proibidas. */
export function MimicaScreen() {
  return <Jogo mime />;
}

function Jogo({ mime }: { mime: boolean }) {
  const { id, matchId } = useLocalSearchParams<{ id: string; matchId?: string }>();
  const sessionId = Number(id);
  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: mime ? MIME_GAME_NAME : FORBIDDEN_GAME_NAME }} />
      {matchId ? (
        <Partida key={matchId} sessionId={sessionId} matchId={Number(matchId)} />
      ) : (
        <Configurar sessionId={sessionId} mime={mime} />
      )}
    </ThemedView>
  );
}

/** "Jogar de novo" mantém a Partida offline ou online (RF-14.16). */
function Configurar({ sessionId, mime }: { sessionId: number; mime: boolean }) {
  const db = useDatabase();
  // MIM-01.1: a Mímica só começa pela Partida online.
  const oneDevice = !mime && lastForbiddenOneDevice(db, sessionId);
  return (
    <SetupScreen footer={useRoomAction(sessionId, !oneDevice)}>
      <ForbiddenSetup
        mime={mime}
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
  const game = state?.proibida;
  useTurnAlert(
    !!turno && !turno.over,
    !!turno?.over && turno.leftMs === 0,
    game && forbiddenAlert(game),
  );

  if (!state) return <NotFound message="Partida não encontrada." />;
  // MIM-04.2: o preset Mímica tem o mesmo nome, e a partida em andamento pode ser a dele.
  if (!game) {
    return (
      <Redirect
        href={{
          pathname: '/sessao/[id]/partida',
          params: { id: String(sessionId), matchId: String(matchId) },
        }}
      />
    );
  }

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
          mime={!!game.config.mime}
          participants={turnPlayers(state.turns).map((playerId) => ({
            id: playerId,
            name: names[playerId] ?? '',
          }))}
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

function Placar({ sessionId, state, names }: Pick<FaseProps, 'sessionId' | 'state' | 'names'>) {
  const teamColor = usePlayerPalette();
  const colors = usePlayerColors(sessionId);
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
            : `Placar · ${roundText(
                currentRoundNumber(state.score),
                state.proibida?.config.rounds ?? 0,
                state.proibida?.config.mime?.target,
              )}`
      }
      rows={rows.map(({ key, position }) => ({
        name: competitorLabel(key, names),
        color: key.startsWith('p:')
          ? colors[Number(key.slice(2))]
          : teamColor(Number(key.slice(2))),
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
  return (
    <MatchHeader
      matchId={matchId}
      state={state}
      lost={state.proibida?.turn ? 'os pontos desta vez' : undefined}
      onUndo={() => applyMatchAction(db, matchId, { type: 'undo' })}
      consult={consult}
    />
  );
}

/** PRO-02: o celular vai para quem descreve; deslizar mostra a palavra e começa o tempo. */
function Passar({
  sessionId,
  matchId,
  state,
  game,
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
  const colors = usePlayerColors(sessionId);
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
          color={
            holder.team !== null
              ? teamColor(holder.team)
              : holder.player === null
                ? undefined
                : colors[holder.player]
          }
          note={
            game.config.mime
              ? `Faça a mímica sem falar. Segure o cartão para ver a palavra. ${
                  isSolo(game) && !own
                    ? 'Só você pode ver: quem emprestou o celular também adivinha. '
                    : ''
                }O tempo começa ao deslizar.`
              : isSolo(game) && !own
                ? 'Só você pode ver a palavra: quem emprestou o celular também adivinha. O tempo começa ao deslizar.'
                : othersSeeWord(game) && !isSolo(game)
                  ? 'Só você e os outros times podem ver a palavra. O tempo começa ao deslizar.'
                  : 'Só você pode ver a palavra. O tempo começa ao deslizar.'
          }
          onReveal={onReveal}
        />
        {semPalavras && (
          <ThemedText accessibilityRole="alert" themeColor="danger">
            {noWords(game)}
          </ThemedText>
        )}
        <Placar sessionId={sessionId} state={state} names={names} />
      </ScrollView>
    </>
  );
}

/** PRO-01.8: sem palavras dos outros times para esta vez, o grupo escreve mais antes de seguir. */
function PedirPalavras({
  sessionId,
  matchId,
  state,
  game,
  names,
  online,
  onWrite,
}: FaseProps & { online: boolean; onWrite: () => void }) {
  const holder = matchTurn(state);
  const { team } = holder;
  return (
    <>
      <KeepAwake />
      <Topo matchId={matchId} state={state} consult={scoreTimeline(sessionId, matchId)} />
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header">
          Acabaram as palavras
          {isSolo(game)
            ? ` para ${turnLabel(holder, names)}`
            : team === null
              ? ''
              : ` para o ${teamName(team)}`}
        </ThemedText>
        <ThemedText>
          {online
            ? 'Cada um escreve palavras novas no próprio celular.'
            : 'Passe o celular para que cada um escreva palavras novas.'}{' '}
          As que já saíram não voltam.
        </ThemedText>
        <Placar sessionId={sessionId} state={state} names={names} />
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
  const cores = usePlayerColorSlots(sessionId);
  const tela = telaProibidaHost(matchId, state, hostId, names, acabaEm, 0, cores);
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
  sessionId,
  matchId,
  state,
  game,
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

  const marcar = (outcome: WordOutcome, quem?: number) => marcarPalavra(db, matchId, outcome, quem);
  const { mime } = game.config;
  const solo = isSolo(game);
  /** PRO-07.3: posição da palavra acertada, à espera de quem acertou. */
  const [escolhendo, setEscolhendo] = useState<number | null>(null);
  if (escolhendo !== null && (!running || escolhendo !== turn.results.length)) setEscolhendo(null);
  const colors = usePlayerColors(sessionId);
  const holder = matchTurn(state);
  const hits = turn.results.filter((r) => r.outcome === 'hit').length;

  return (
    <>
      <KeepAwake />
      {!running && <Topo matchId={matchId} state={state} />}
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          Vez de{' '}
          <InlinePlayerName
            name={turnLabel(holder, names)}
            color={holder.player === null ? undefined : colors[holder.player]}
          />{' '}
          · {hitsText(hits)}
        </ThemedText>
        <TimerReadout text={formatRemaining(left)} label="Tempo restante" />
        {escolhendo !== null ? (
          <WhoGuessed
            people={forbiddenGuessers(state).map((id) => ({
              id,
              name: names[id] ?? '',
              color: colors[id],
            }))}
            onPick={(id) => {
              setEscolhendo(null);
              marcar('hit', id);
            }}
            onBack={() => setEscolhendo(null)}
          />
        ) : running && mime ? (
          <HeldWordCard word={turn.word} />
        ) : running ? (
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
        {running && escolhendo === null && (
          <PrimaryButton
            label="Pausar"
            icon="pause"
            variant="secondary"
            size="medium"
            onPress={pausar}
          />
        )}
      </ScrollView>
      {escolhendo === null && (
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
                {!mime && !solo && (
                  <PrimaryButton
                    label="Falou proibida"
                    icon="message-off-outline"
                    variant="danger"
                    size="medium"
                    style={styles.flex}
                    onPress={() => marcar('foul')}
                  />
                )}
              </View>
              <PrimaryButton
                label="Acertou"
                icon={ACTION_ICONS.confirmar}
                onPress={() => (solo ? setEscolhendo(turn.results.length) : marcar('hit'))}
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
      )}
    </>
  );
}

/** PRO-04: o grupo confere as palavras da vez antes de os pontos entrarem. */
function Conferir({
  sessionId,
  matchId,
  state,
  game,
  names,
  turn,
}: FaseProps & { turn: ForbiddenTurn }) {
  const db = useDatabase();
  const theme = useTheme();
  const holder = matchTurn(state);
  const { team } = holder;
  const solo = isSolo(game);
  const pending = missingGuesser(game);
  const points = forbiddenTurnPoints(game);
  const colors = usePlayerColors(sessionId);
  // Quem acertou e saiu da sessão continua marcado (RF-01.7).
  const scored = turn.results.flatMap(({ by }) => (by === undefined ? [] : [by]));
  const guessers = [...new Set([...forbiddenGuessers(state), ...scored])].map((id) => ({
    value: id,
    label: names[id] ?? '',
    markerColor: colors[id],
  }));
  return (
    <>
      <KeepAwake />
      <Topo matchId={matchId} state={state} consult={scoreTimeline(sessionId, matchId)} />
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header">
          {turnOverText(turn.endedByHit, turn.leftMs > 0)}
        </ThemedText>
        <Notice
          tone="success"
          text={`${solo ? `${turnLabel(holder, names)}: ` : team === null ? '' : `${teamName(team)}: `}${pointsText(points)} nesta vez`}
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
                ...(game.config.mime
                  ? []
                  : [{ value: 'foul' as const, label: OUTCOME_LABELS.foul }]),
              ]}
              value={result.outcome}
              onChange={(outcome) => correctWord(db, matchId, index, outcome)}
            />
            {solo && result.outcome === 'hit' && (
              <SegmentedControl<number>
                wrap
                label="Quem acertou?"
                accessibilityLabel={`Quem acertou ${result.text}?`}
                options={guessers}
                value={result.by}
                onChange={(by) => correctWord(db, matchId, index, 'hit', by)}
              />
            )}
          </View>
        ))}
        <Placar sessionId={sessionId} state={state} names={names} />
      </ScrollView>
      <ScreenFooter>
        {pending && (
          <ThemedText type="small" themeColor="danger">
            Escolha quem acertou cada palavra.
          </ThemedText>
        )}
        <PrimaryButton
          disabled={pending}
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
  return (
    <MatchEnd
      sessionId={sessionId}
      matchId={matchId}
      pathname={
        state.proibida?.config.mime ? '/sessao/[id]/mimica' : '/sessao/[id]/palavra-proibida'
      }
      state={state}
      names={names}
      onUndo={() => applyMatchAction(db, matchId, { type: 'undo' })}
      onMenu={() =>
        router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } })
      }>
      <Placar sessionId={sessionId} state={state} names={names} />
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
