import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { CountdownTimer } from '@/components/countdown-timer';
import { useDatabase } from '@/components/database-provider';
import { FieldLabel } from '@/components/field-label';
import { HeaderIconButton } from '@/components/header-icon-button';
import { KeepAwake } from '@/components/keep-awake';
import { KeyboardAvoidingScreen } from '@/components/keyboard-avoiding-screen';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { PlayerColorMark } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { SegmentedControl } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { applyMatchAction, matchByIdQuery, MatchReopenConflict } from '@/db/matches-repository';
import { matches, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import {
  closeLetterRound,
  drawLetter,
  goToCategory,
  lastStopConfig,
  markAnswer,
  saveLetterTime,
  startScoring,
  startStop,
} from '@/db/stop-repository';
import { useDbQuery } from '@/db/use-db-query';
import { competitorLabel, joinNames, type MatchState } from '@/domain/match';
import { matchPlacement, ordinal } from '@/domain/placement';
import { currentRoundNumber, totals } from '@/domain/scoring';
import {
  addStopCategory,
  DEFAULT_STOP_CONFIG,
  HARD_LETTERS,
  isFinalStopRound,
  MAX_STOP_CATEGORY_LENGTH,
  MAX_STOP_ROUNDS,
  MIN_STOP_PLAYERS,
  STOP_CATEGORIES,
  STOP_MARKS,
  STOP_ROUND_OPTIONS,
  stopCategoryErrorMessage,
  stopPlayers,
  stopRoundPoints,
  type StopGame,
  type StopMark,
  type StopRound,
} from '@/domain/stop';
import { usePlayerColors, type PlayerColorMap } from '@/hooks/use-player-colors';
import { useScoreColors } from '@/hooks/use-score-colors';
import { useTheme } from '@/hooks/use-theme';

/** STP-02.4: a mesa toda precisa perceber o fim do tempo. */
const ROUND_ALERT = { vibrate: true, sound: true };

const ROUND_LABELS: Record<string, string> = {
  null: 'Sem timer',
  60: '1 min',
  120: '2 min',
  180: '3 min',
};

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

/** STP-01: categorias, tempo, rodadas e letras. */
function Configurar({ sessionId }: { sessionId: number }) {
  const db = useDatabase();
  const theme = useTheme();
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const [config, setConfig] = useState(() => lastStopConfig(db, sessionId) ?? DEFAULT_STOP_CONFIG);
  // Sugeridas mais as do grupo, na ordem em que apareceram; desmarcar não tira da tela.
  const [options, setOptions] = useState<string[]>(() => [
    ...new Set([...STOP_CATEGORIES, ...config.categories]),
  ]);
  const [nova, setNova] = useState('');
  const [erroCategoria, setErroCategoria] = useState<string>();
  const [erro, setErro] = useState<string>();
  const enough = players.length >= MIN_STOP_PLAYERS;

  const marcar = (category: string, checked: boolean) => {
    if (!checked) {
      setErroCategoria(undefined);
      setConfig({ ...config, categories: config.categories.filter((c) => c !== category) });
      return;
    }
    const result = addStopCategory(config.categories, category);
    setErroCategoria(result.ok ? undefined : stopCategoryErrorMessage[result.error]);
    if (result.ok) setConfig({ ...config, categories: result.categories });
  };
  const adicionar = () => {
    // Digitar uma sugerida desmarcada só a marca, sem criar outra igual.
    const existing = options.find((o) => !addStopCategory([o], nova).ok);
    if (nova.trim() && existing && !config.categories.includes(existing)) {
      marcar(existing, true);
      setNova('');
      return;
    }
    const result = addStopCategory(config.categories, nova);
    setErroCategoria(result.ok ? undefined : stopCategoryErrorMessage[result.error]);
    if (!result.ok) return;
    setConfig({ ...config, categories: result.categories });
    setOptions([...options, result.categories[result.categories.length - 1]]);
    setNova('');
  };
  const comecar = () => {
    const matchId = startStop(
      db,
      sessionId,
      players.map((p) => p.id),
      config,
    );
    if (matchId === null) {
      setErro('Já há uma partida de Stop em andamento. Continue pelo menu.');
    } else {
      router.setParams({ matchId: String(matchId) });
    }
  };

  return (
    <KeyboardAvoidingScreen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ThemedText>
          O app sorteia uma letra e cada um escreve no papel uma palavra por categoria. Quem termina
          primeiro grita Stop!
        </ThemedText>
        {!enough && <Notice text={`O Stop precisa de pelo menos ${MIN_STOP_PLAYERS} jogadores.`} />}

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <FieldLabel>Categorias</FieldLabel>
          {options.map((category) => (
            <CheckboxRow
              key={category}
              label={category}
              checked={config.categories.includes(category)}
              onChange={(checked) => marcar(category, checked)}
            />
          ))}
          <TextField
            accessibilityLabel="Nova categoria"
            placeholder="Outra categoria"
            value={nova}
            onChangeText={(text) => {
              setNova(text);
              setErroCategoria(undefined);
            }}
            maxLength={MAX_STOP_CATEGORY_LENGTH}
            onSubmitEditing={adicionar}
          />
          {erroCategoria && (
            <ThemedText type="small" accessibilityRole="alert" themeColor="danger">
              {erroCategoria}
            </ThemedText>
          )}
          <PrimaryButton
            label="Adicionar categoria"
            icon={ACTION_ICONS.criar}
            variant="secondary"
            size="medium"
            disabled={!nova.trim()}
            onPress={adicionar}
          />
        </View>

        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <SegmentedControl<string>
            label="Tempo da rodada"
            accessibilityLabel="Tempo da rodada"
            wrap
            options={STOP_ROUND_OPTIONS.map((s) => ({
              value: String(s),
              label: ROUND_LABELS[String(s)],
            }))}
            value={String(config.seconds)}
            onChange={(value) =>
              setConfig({
                ...config,
                seconds: STOP_ROUND_OPTIONS.find((s) => String(s) === value) ?? null,
              })
            }
          />
          <FieldLabel>Rodadas</FieldLabel>
          <Stepper
            label="rodadas"
            value={config.rounds}
            min={1}
            max={MAX_STOP_ROUNDS}
            onChange={(rounds) => setConfig({ ...config, rounds })}
          />
          <CheckboxRow
            label={`Incluir letras difíceis (${joinNames(HARD_LETTERS)})`}
            checked={config.hardLetters}
            onChange={(hardLetters) => setConfig({ ...config, hardLetters })}
          />
        </View>

        {erro && (
          <ThemedText accessibilityRole="alert" themeColor="danger">
            {erro}
          </ThemedText>
        )}
      </ScrollView>
      <ScreenFooter>
        <PrimaryButton
          label="Começar Stop"
          icon={ACTION_ICONS.comecar}
          disabled={!enough || config.categories.length === 0}
          onPress={comecar}
        />
      </ScreenFooter>
    </KeyboardAvoidingScreen>
  );
}

type FaseProps = {
  sessionId: number;
  matchId: number;
  state: MatchState;
  game: StopGame;
  names: Record<number, string>;
  colors: PlayerColorMap;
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

  const state = row?.state;
  const game = state?.stop;
  if (!row || row.sessionId !== sessionId || !state || !game) {
    return <NotFound message="Partida não encontrada." />;
  }
  const names: Record<number, string> = { ...state.departed };
  for (const p of players) names[p.id] = p.name;
  const props = { sessionId, matchId, state, game, names, colors };
  const sortear = () => {
    setDrawn(true);
    drawLetter(db, matchId);
  };

  return (
    <>
      <EvolucaoNoTopo sessionId={sessionId} matchId={matchId} />
      {state.status === 'playing' && <KeepAwake />}
      {state.status === 'finished' ? (
        // Desfazer o fim no meio da escrita volta com o tempo parado, como ao reabrir a tela.
        <Fim {...props} onUndo={() => setDrawn(false)} />
      ) : !game.round ? (
        <Sortear {...props} onDraw={sortear} />
      ) : game.round.phase === 'writing' ? (
        <Escrever {...props} round={game.round} autoStart={drawn} onDraw={sortear} />
      ) : (
        <Conferir {...props} round={game.round} />
      )}
    </>
  );
}

/** Ícone da evolução do placar (RF-05.10). */
function EvolucaoNoTopo({ sessionId, matchId }: { sessionId: number; matchId: number }) {
  return (
    <Stack.Screen
      options={{
        headerRight: () => (
          <HeaderIconButton
            icon="chart-line"
            accessibilityLabel="Ver evolução do placar"
            onPress={() =>
              router.push({
                pathname: '/sessao/[id]/partida-evolucao',
                params: { id: String(sessionId), matchId: String(matchId) },
              })
            }
          />
        ),
      }}
    />
  );
}

function Placar({ state, names, colors }: FaseProps) {
  const theme = useTheme();
  const scoreColors = useScoreColors(colors, state.score.competitors);
  const finished = state.status === 'finished';
  const showPosition = finished && !state.result?.stopped;
  const sums = totals(state.score);
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">
        {showPosition ? 'Colocação final' : finished ? 'Placar ao encerrar' : 'Placar'}
      </ThemedText>
      {matchPlacement(state).map(({ key, position, departed }) => {
        const name = `${showPosition ? `${ordinal(position)} ` : ''}${competitorLabel(key, names)}${departed ? ' (saiu)' : ''}`;
        return (
          <View
            key={key}
            accessible
            accessibilityLabel={`${name}: ${pointsText(sums[key])}`}
            style={styles.linha}>
            <PlayerColorMark color={scoreColors[key]} />
            <ThemedText style={styles.flex}>{name}</ThemedText>
            <ThemedText type="subtitle">{sums[key]}</ThemedText>
          </View>
        );
      })}
    </View>
  );
}

/** Desfazer e Encerrar, em botões médios (guia de interface, T4). */
function Controles({ matchId, state }: { matchId: number; state: MatchState }) {
  const db = useDatabase();
  const [confirmar, setConfirmar] = useState(false);
  const encerrar = (stopped: boolean) => {
    setConfirmar(false);
    applyMatchAction(db, matchId, { type: 'finish', stopped });
  };
  return (
    <>
      <View style={styles.row}>
        <PrimaryButton
          label="Desfazer"
          variant="secondary"
          size="medium"
          icon={ACTION_ICONS.desfazer}
          style={styles.flex}
          disabled={!state.undo}
          onPress={() => applyMatchAction(db, matchId, { type: 'undo' })}
        />
        <PrimaryButton
          label="Encerrar"
          variant="danger"
          size="medium"
          icon={ACTION_ICONS.encerrar}
          style={styles.flex}
          onPress={() => setConfirmar(true)}
        />
      </View>
      <ConfirmDialog
        visible={confirmar}
        title="Encerrar partida?"
        tone="danger"
        message={
          state.stop?.round
            ? 'O resultado é calculado pelo placar atual, sem os pontos desta rodada.'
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
        onCancel={() => setConfirmar(false)}
      />
    </>
  );
}

const rodada = (state: MatchState, game: StopGame) =>
  `Rodada ${currentRoundNumber(state.score)} de ${game.config.rounds}`;

/** STP-02.1: entre as rodadas, o placar e o sorteio da letra. */
function Sortear({ onDraw, ...props }: FaseProps & { onDraw: () => void }) {
  const { matchId, state, game } = props;
  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle" accessibilityRole="header">
          {rodada(state, game)}
        </ThemedText>
        <ThemedText>
          Cada um prepara no papel: {game.config.categories.join(', ')}. O tempo começa com a letra.
        </ThemedText>
        <Placar {...props} />
        {game.used.length > 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            Letras que já saíram: {game.used.join(', ')}
          </ThemedText>
        )}
      </ScrollView>
      <ScreenFooter>
        <Controles matchId={matchId} state={state} />
        <PrimaryButton label="Sortear letra" icon="alphabetical-variant" onPress={onDraw} />
      </ScreenFooter>
    </>
  );
}

/** STP-02: a letra em tamanho grande, as categorias e o tempo. */
function Escrever({
  matchId,
  state,
  game,
  round,
  autoStart,
  onDraw,
}: FaseProps & { round: StopRound; autoStart: boolean; onDraw: () => void }) {
  const db = useDatabase();
  const theme = useTheme();
  return (
    <>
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
            alert={ROUND_ALERT}
            autoStart={autoStart}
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
        <Controles matchId={matchId} state={state} />
        <PrimaryButton
          label="Stop!"
          icon="hand-back-left-outline"
          onPress={() => startScoring(db, matchId)}
        />
      </ScreenFooter>
    </>
  );
}

/** STP-03: uma categoria por vez, com os pontos de cada jogador. */
function Conferir({
  matchId,
  state,
  game,
  round,
  names,
  colors,
}: FaseProps & { round: StopRound }) {
  const db = useDatabase();
  const theme = useTheme();
  const index = round.category;
  const { categories } = game.config;
  const last = index === categories.length - 1;
  return (
    <>
      <ScrollView key={index} contentContainerStyle={styles.content}>
        <ThemedText type="small" themeColor="textSecondary">
          Categoria {index + 1} de {categories.length}
        </ThemedText>
        <ThemedText type="subtitle" accessibilityRole="header">
          {categories[index]} com {round.letter}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          10 para resposta única, 5 para repetida e 0 para vazia ou errada.
        </ThemedText>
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
            <SegmentedControl<StopMark>
              accessibilityLabel={`Pontos de ${names[id]}`}
              options={STOP_MARKS.map((mark) => ({
                value: mark,
                label: String(mark),
                accessibilityLabel: `${names[id]}: ${pointsText(mark)}`,
              }))}
              value={round.marks[index]?.[id] ?? 0}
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
        <Controles matchId={matchId} state={state} />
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
  const [conflito, setConflito] = useState<number | null>(null);
  const winners = (state.result?.winners ?? []).map((key) => competitorLabel(key, names));
  const abrir = (params: { matchId?: string }) =>
    router.replace({
      pathname: '/sessao/[id]/stop',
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
        <Placar {...props} />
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
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
