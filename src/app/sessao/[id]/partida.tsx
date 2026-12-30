import {
  Redirect,
  router,
  Stack,
  useIsFocused,
  useLocalSearchParams,
  useNavigation,
} from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Card } from '@/components/card';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { CountdownTimer } from '@/components/countdown-timer';
import { useDatabase } from '@/components/database-provider';
import { GameHeader, scoreTimeline } from '@/components/game-header';
import { IconButton } from '@/components/icon-button';
import { NotFound } from '@/components/not-found';
import { PassTurnDialog } from '@/components/pass-turn-dialog';
import { InlinePlayerName, InlinePlayerNames } from '@/components/player-color-mark';
import { initialOf, PlayerPawn } from '@/components/player-pawns';
import { PrimaryButton } from '@/components/primary-button';
import { TableBoard, TableRoundDialog, TableRoundsDialog } from '@/components/table-board';
import { roundInputs } from '@/domain/table';
import { RoundScoreDialog } from '@/components/round-score-dialog';
import { ScreenFooter } from '@/components/screen-footer';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TurnBanner } from '@/components/turn-banner';
import { UndoDialog } from '@/components/undo-dialog';
import { ACTION_ICONS, UTILITY_ICONS } from '@/constants/icons';
import { Radius, ScreenContent, Spacing } from '@/constants/theme';
import { applyMatchAction, matchByIdQuery, MatchReopenConflict } from '@/db/matches-repository';
import { matches, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import {
  asksHit,
  competitorLabel,
  hitScoreKey,
  isLastTurnOfRound,
  joinNames,
  matchTurn,
  needsTieBreak,
  pendingVictory,
  scoreAfterHit,
  turnLabel,
  undoLabel,
  type MatchAction,
} from '@/domain/match';
import { matchPlacement, ordinal } from '@/domain/placement';
import { UTILITY_SHORTCUTS, type UtilityShortcut } from '@/domain/preset';
import {
  closedRounds,
  currentRoundNumber,
  playerKey,
  totals,
  type ScoreKey,
} from '@/domain/scoring';
import { todosConectados } from '@/domain/online/lobby';
import { teamName } from '@/domain/teams';
import type { CountdownState } from '@/domain/timer';
import { useSharedMatch } from '@/hooks/use-shared-match';
import {
  DEFAULT_ORDER_VIEW,
  hasTurns,
  turnPlayers,
  upcomingTurns,
  type TurnHolder,
} from '@/domain/turns';
import { usePlayerColors, usePlayerColorSlots, usePlayerPalette } from '@/hooks/use-player-colors';
import { useSalaHost } from '@/hooks/use-sala-host';
import { useScoreColors } from '@/hooks/use-score-colors';
import { useTheme } from '@/hooks/use-theme';

type RoundAction = Extract<MatchAction, { type: 'closeRound' | 'pass' }>;
type Dialog = 'undo' | 'finish' | 'tieBreak' | 'pass' | RoundAction | null;

const SHORTCUT_ROUTES = {
  dados: '/sessao/[id]/dados',
  roleta: '/sessao/[id]/roleta',
  timer: '/sessao/[id]/timer',
  contadores: '/sessao/[id]/contadores',
  dedos: '/sessao/[id]/dedos',
  palavras: '/sessao/[id]/palavras',
  campainha: '/sessao/[id]/campainha',
} as const satisfies Record<UtilityShortcut, string>;

const shortcutLabel = (shortcut: UtilityShortcut) =>
  UTILITY_SHORTCUTS.find((u) => u.value === shortcut)?.label ?? shortcut;

/** Partida em andamento: vez (RF-03), placar (RF-05) e desfazer (RF-11). */
export default function MatchScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const focused = useIsFocused();
  const navigation = useNavigation();
  const { id, matchId: rawMatchId } = useLocalSearchParams<{ id: string; matchId: string }>();
  const sessionId = Number(id);
  const matchId = Number(rawMatchId);

  const row = useDbQuery(() => matchByIdQuery(db, matchId).get() ?? null, [matches], matchId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const state = row?.state ?? null;
  const playerColors = usePlayerColors(sessionId);
  const playerSlots = usePlayerColorSlots(sessionId);
  // Em tela estreita, o placar aperta para o nome caber ao lado dos botões (RF-05.15).
  const narrow = useWindowDimensions().width < 390;
  const teamColor = usePlayerPalette();
  const scoreColors = useScoreColors(playerColors, state?.score.competitors);
  const turnNumber = state?.turns.turnNumber ?? 0;
  // Tela "Passe o celular" (RF-03.6): aparece quando a vez muda depois que a tela abriu.
  const [seenTurn, setSeenTurn] = useState(turnNumber);
  // Desfazer uma passagem de vez faz a vez voltar: não pede para passar o celular de novo.
  if (turnNumber < seenTurn) setSeenTurn(turnNumber);
  // RF-14.5: com todos no próprio aparelho, o celular do host não passa de mão em mão. Quem
  // saiu da sessão no meio da partida não conta.
  const sala = useSalaHost();
  const semPassar =
    !!state &&
    sala.fase === 'aberta' &&
    sala.sessionId === sessionId &&
    todosConectados(
      sala.lobby,
      sala.hostId,
      turnPlayers(state.turns).filter((id) => players.some((p) => p.id === id)),
    );
  if (semPassar && turnNumber > seenTurn) setSeenTurn(turnNumber);

  // RF-04.15: tempo que faltava ao abrir outra tela, só para a mesma vez e a mesma duração.
  const [pausedTimer, setPausedTimer] = useState<{ key: string; leftMs: number } | null>(null);

  const [dialog, setDialog] = useState<Dialog>(null);
  const [tableHistory, setTableHistory] = useState(false);
  const [editing, setEditing] = useState<ScoreKey | null>(null);
  const [editValue, setEditValue] = useState('');
  const [conflictingMatch, setConflictingMatch] = useState<number | null>(null);

  const names: Record<number, string> = useMemo(
    () => ({ ...state?.departed, ...Object.fromEntries(players.map((p) => [p.id, p.name])) }),
    [state?.departed, players],
  );
  const timerSeconds =
    state && hasTurns(state.config.turnUnit) ? state.config.timer?.seconds : undefined;
  const timerKey = `${matchId}:${turnNumber}:${timerSeconds ?? ''}`;
  const [clock, setClock] = useState<{ key: string; snapshot: CountdownState } | null>(null);
  const reportClock = useCallback(
    (snapshot: CountdownState) => setClock({ key: timerKey, snapshot }),
    [timerKey],
  );
  const canShare =
    row?.sessionId === sessionId && row.presetId === null && !state?.proibida && !state?.stop;
  const sharedClock = useMemo(() => {
    if (timerSeconds === undefined || turnNumber > seenTurn) return null;
    if (clock?.key === timerKey) return clock.snapshot;
    return { leftMs: timerSeconds * 1000 };
  }, [clock, seenTurn, timerKey, timerSeconds, turnNumber]);
  useSharedMatch(
    sessionId,
    focused &&
      canShare &&
      (state?.config.table?.score !== false || hasTurns(state.config.turnUnit)),
    state,
    row?.gameName || 'Partida livre',
    names,
    sharedClock,
  );

  if (!row || row.sessionId !== sessionId || !state) {
    return <NotFound message="Partida não encontrada." />;
  }
  // PRO-01.5, MIM-01.6: a partida de Palavra proibida ou de Mímica continua na tela do jogo.
  if (state.proibida) {
    return (
      <Redirect
        href={{
          pathname: state.proibida.config.mime
            ? '/sessao/[id]/mimica'
            : '/sessao/[id]/palavra-proibida',
          params: { id: String(sessionId), matchId: String(matchId) },
        }}
      />
    );
  }

  // STP-01.6: a partida de Stop continua na tela do jogo.
  if (state.stop) {
    return (
      <Redirect
        href={{
          pathname: '/sessao/[id]/stop',
          params: { id: String(sessionId), matchId: String(matchId) },
        }}
      />
    );
  }

  // TOP-01.4: a partida de Meu top 5 continua na tela do jogo.
  if (state.top5) {
    return (
      <Redirect
        href={{
          pathname: '/sessao/[id]/meu-top-5',
          params: { id: String(sessionId), matchId: String(matchId) },
        }}
      />
    );
  }

  const act = (action: MatchAction) => applyMatchAction(db, matchId, action);
  const undo = () => {
    try {
      act({ type: 'undo' });
    } catch (error) {
      if (!(error instanceof MatchReopenConflict)) throw error;
      setConflictingMatch(error.activeMatchId);
    }
  };
  const undoText = state.undo ? undoLabel[state.undo.action] : 'Desfazer';
  const { config, turns, score } = state;
  const playing = state.status === 'playing';
  const holder = matchTurn(state);
  function turnColor({ player, team }: TurnHolder) {
    return player !== null ? playerColors[player] : team !== null ? teamColor(team) : undefined;
  }
  const holderText = turnLabel(holder, names);
  const holderColor = turnColor(holder);
  const holderSlot =
    holder.player !== null ? playerSlots[holder.player] : (holder.team ?? undefined);
  const label = (key: ScoreKey) => competitorLabel(key, names);
  const sums = totals(score);
  const currentRound = score.rounds[score.rounds.length - 1];
  const victory = pendingVictory(state);
  const tied = needsTieBreak(state);

  const scoring = config.table?.score !== false;
  const tableProps =
    config.table && state.table
      ? {
          config: config.table,
          state: state.table,
          teams: state.teams?.length ?? 0,
          label: (k: string) => (k === 'table' ? 'Mesa' : label(k)),
          // RF-01.15, RF-21: a mesa pode ter donos que não pontuam no placar.
          color: (key: string) => {
            const [kind, raw] = key.split(':');
            if (kind === 'p') return playerColors[Number(raw)];
            if (kind === 't') return teamColor(Number(raw));
            return undefined;
          },
        }
      : null;
  const collect = !!config.table && roundInputs(config.table).length > 0;
  const turnsOn = hasTurns(config.turnUnit);
  const showHandoff = playing && turnsOn && turnNumber > seenTurn && holderText !== '';
  // RF-05.13: adia a ação inteira, inclusive o acerto e a troca de vez, até confirmar.
  const requestRoundAction = (action: RoundAction) => {
    if (
      (config.adjustOnClose || (collect && !action.inputs)) &&
      (action.type === 'closeRound' || action.closeRound)
    ) {
      setDialog(action);
    } else {
      setDialog(null);
      act(action);
    }
  };
  const closeRound = () => requestRoundAction({ type: 'closeRound' });

  // Ao passar a vez (RF-05.12, RF-03.10): pergunta se acertou e, na última vez da
  // rodada, oferece fechar a rodada. Sem nada a perguntar, passa direto.
  const hitKey = asksHit(state) ? hitScoreKey(state) : null;
  const lastOfRound = !!config.offerCloseRound && isLastTurnOfRound(state);
  // Se o grupo já está passando a vez, o timer não deve pedir outra passagem (RF-04.6). Na
  // confirmação do desfazer também não: a passagem cairia na vez que acabou de voltar.
  const passing = dialog === 'pass' || (typeof dialog === 'object' && dialog?.type === 'pass');
  const requestPass = () => {
    if (hitKey !== null || lastOfRound) setDialog('pass');
    else act({ type: 'pass' });
  };

  const finishOrTieBreak = () => {
    if (tied) setDialog('tieBreak');
    else {
      setDialog(null);
      act({ type: 'finish' });
    }
  };

  // Exibição da ordem (RF-03.9): a partir de quem tem a vez, no sentido atual.
  const orderView = config.orderView ?? DEFAULT_ORDER_VIEW;
  const upcoming = upcomingTurns(turns).map((h) => ({
    name: turnLabel(h, names),
    color: turnColor(h),
  }));
  const next = upcoming[1];

  const eliminated = turns.eliminated.map((seat) =>
    config.turnUnit === 'team'
      ? { name: teamName(seat), color: teamColor(seat) }
      : { name: names[seat] ?? '?', color: playerColors[seat] },
  );
  const hasRules = config.rules.skip || config.rules.reverse || config.rules.eliminate;
  const hasTurnTools = hasRules || !!config.timer || eliminated.length > 0;
  // No peão do placar: a inicial da pessoa ou o número do time.
  const scorePawn = (key: ScoreKey) => {
    const id = Number(key.slice(2));
    return key.startsWith('t:')
      ? { symbol: `${id + 1}`, slot: id }
      : { symbol: initialOf(label(key)), slot: playerSlots[id] };
  };
  const namedScore = (key: ScoreKey) => ({ name: label(key), color: scoreColors[key] });
  const winners = state.result?.winners.map(namedScore) ?? [];

  const allOut =
    !!config.table?.eliminate &&
    !!victory &&
    !!state.table &&
    state.table.players.every((id) => state.table?.eliminated.includes(playerKey(id)));
  const canUndoRound = state.undo?.action === 'closeRound' || state.undo?.action === 'pass';
  const victoryTitle =
    victory?.length === 0
      ? 'Encerrar sem vencedor?'
      : victory && victory.length > 1
        ? `Empate entre ${joinNames(victory.map(label))}. Encerrar partida?`
        : victory
          ? `${label(victory[0])} venceu! Encerrar partida?`
          : '';

  const stopped = !!state.result?.stopped;
  const finalLabel =
    stopped || winners.length === 0
      ? 'Sem vencedor'
      : state.result?.draw
        ? `Empate: ${joinNames(winners.map((p) => p.name))}`
        : `${winners[0].name} venceu`;

  const endText =
    config.scoring.win.end.type === 'score'
      ? `Até ${config.scoring.win.end.target} pontos`
      : config.scoring.win.end.type === 'rounds'
        ? `${config.scoring.win.end.count} rodadas`
        : 'Fim manual';
  const winnerText = config.scoring.win.winner === 'highest' ? 'maior vence' : 'menor vence';

  const saveEdit = () => {
    if (editing) {
      const value = Number.parseInt(editValue, 10);
      if (Number.isFinite(value)) act({ type: 'setRoundPoints', key: editing, value });
    }
    setEditing(null);
  };

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: row.gameName || 'Partida' }} />
      {/* No topo: desfazer, encerrar e a consulta (RF-05.10, RF-21.4). */}
      <GameHeader
        undo={{ label: undoText, disabled: !state.undo, onPress: () => setDialog('undo') }}
        endLabel="Encerrar partida"
        onEnd={playing ? () => setDialog('finish') : undefined}
        consult={
          scoring
            ? scoreTimeline(sessionId, matchId)
            : tableProps
              ? { icon: 'table', label: 'Rodadas', onPress: () => setTableHistory(true) }
              : undefined
        }
      />
      {tableProps && tableHistory && (
        <TableRoundsDialog {...tableProps} onClose={() => setTableHistory(false)} />
      )}
      <ScrollView contentContainerStyle={styles.content}>
        {/* Sem turno (RF-03.8): o card da vez some, fica só o placar. */}
        {playing && !turnsOn ? null : playing ? (
          <>
            <TurnBanner
              label="Vez de"
              name={holderText || 'Ninguém'}
              nameLabel={`Vez de ${holderText}`}
              slot={holderSlot}
              next={orderView === 'next' && next?.name ? next : undefined}
              order={orderView === 'all' && upcoming.length > 1 ? upcoming : undefined}
            />
            {hasTurnTools && (
              <Card>
                {config.rules.reverse && (
                  <ThemedText type="small" themeColor="textSecondary">
                    Sentido: {turns.direction === 1 ? 'normal' : 'invertido'}
                  </ThemedText>
                )}
                {/* Timer por turno (RF-04.1): recomeça a cada vez, depois do "Passe o celular".
                Com outra tela em foco, sai da tela e volta pausado (RF-04.15). */}
                {focused && config.timer && !showHandoff && (
                  <CountdownTimer
                    key={timerKey}
                    seconds={config.timer.seconds}
                    onChange={canShare ? reportClock : undefined}
                    alert={config.timer.alert}
                    savedLeftMs={pausedTimer?.key === timerKey ? pausedTimer.leftMs : null}
                    onSave={(leftMs) =>
                      // Em foco, o timer só sai porque a vez mudou: não há o que retomar.
                      setPausedTimer(navigation.isFocused() ? null : { key: timerKey, leftMs })
                    }
                    onExpire={
                      config.timer.onExpire === 'pass' && !passing && dialog !== 'undo'
                        ? () => {
                            if (navigation.isFocused()) requestPass();
                          }
                        : undefined
                    }
                    deferExpire={dialog !== null || editing !== null || !!victory}
                  />
                )}
                {hasRules && (
                  <View style={[styles.row, styles.rules]}>
                    {config.rules.skip && (
                      <PrimaryButton
                        label="Pular"
                        icon="skip-next"
                        variant="secondary"
                        size="medium"
                        style={styles.rule}
                        onPress={() => act({ type: 'skip' })}
                      />
                    )}
                    {config.rules.reverse && (
                      <PrimaryButton
                        label="Inverter"
                        icon="swap-vertical"
                        variant="secondary"
                        size="medium"
                        style={styles.rule}
                        onPress={() => act({ type: 'reverse' })}
                      />
                    )}
                    {config.rules.eliminate && (
                      <PrimaryButton
                        label="Eliminar"
                        icon="account-remove-outline"
                        variant="secondary"
                        size="medium"
                        style={styles.rule}
                        onPress={() => act({ type: 'eliminate' })}
                      />
                    )}
                  </View>
                )}
                {eliminated.length > 0 && (
                  <ThemedText type="small" themeColor="textSecondary">
                    Eliminados: <InlinePlayerNames names={eliminated} />
                  </ThemedText>
                )}
              </Card>
            )}
          </>
        ) : (
          <Card style={styles.turnCard}>
            <ThemedText type="small" themeColor="textSecondary">
              {stopped ? 'Partida interrompida' : 'Partida encerrada'}
            </ThemedText>
            <ThemedText type="title" style={styles.turnName} accessibilityLabel={finalLabel}>
              {state.result?.stopped ? (
                'Sem vencedor'
              ) : state.result?.draw ? (
                <>
                  Empate: <InlinePlayerNames names={winners} lastSeparator=" e " />
                </>
              ) : winners.length ? (
                <>
                  <InlinePlayerName {...winners[0]} /> venceu
                </>
              ) : (
                'Sem vencedor'
              )}
            </ThemedText>
          </Card>
        )}

        {tableProps && (
          <TableBoard
            {...tableProps}
            act={act}
            playing={playing}
            onHistory={scoring ? () => setTableHistory(true) : undefined}
          />
        )}
        {playing && turnsOn && !scoring && (
          <PrimaryButton
            label="Fechar rodada"
            icon="check-circle-outline"
            size="medium"
            variant="secondary"
            onPress={closeRound}
          />
        )}
        {scoring && (
          <Card>
            <View style={styles.rowBetween}>
              <ThemedText type="smallBold">
                {playing
                  ? `Placar · Rodada ${currentRoundNumber(score)}`
                  : stopped
                    ? 'Placar ao encerrar'
                    : 'Colocação final'}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {endText}, {winnerText}
              </ThemedText>
            </View>
            {/* Encerrada, o placar vira a colocação final (RF-05.9). */}
            {/* Encerrada sem vencedor (RF-05.11): o placar de quando parou, sem posição. */}
            {(playing
              ? score.competitors.map((key) => ({ key, position: null as number | null }))
              : stopped
                ? matchPlacement(state).map(({ key }) => ({ key, position: null }))
                : matchPlacement(state)
            ).map(({ key, position }) => {
              const frozen = score.frozen.includes(key);
              const name = label(key);
              const roundPoints = currentRound[key] ?? 0;
              const signedRoundPoints = roundPoints > 0 ? `+${roundPoints}` : `${roundPoints}`;
              return (
                <View key={key} style={[styles.scoreRow, narrow && styles.narrowGap]}>
                  <View style={[styles.scoreName, narrow && styles.narrowGap]}>
                    <PlayerPawn {...scorePawn(key)} size={narrow ? 32 : 40} />
                    <View style={styles.scoreText}>
                      <ThemedText style={styles.playerName}>
                        {position !== null ? `${ordinal(position)} ` : ''}
                        {name}
                        {frozen ? ' (saiu)' : ''}
                      </ThemedText>
                      {playing && roundPoints !== 0 && (
                        <ThemedText
                          themeColor="textSecondary"
                          accessibilityLabel={`Nesta rodada: ${signedRoundPoints}`}>
                          {signedRoundPoints}
                        </ThemedText>
                      )}
                    </View>
                  </View>
                  <View style={styles.scoreControls}>
                    {playing && !frozen && (
                      <IconButton
                        icon="−"
                        accessibilityLabel={`Tirar 1 ponto de ${name}`}
                        onPress={() => act({ type: 'addPoints', key, delta: -1 })}
                      />
                    )}
                    <Pressable
                      disabled={!playing || frozen}
                      accessibilityRole="button"
                      accessibilityLabel={`Pontos de ${name}: ${sums[key]}. Toque para digitar os pontos da rodada`}
                      onPress={() => {
                        setEditValue(String(roundPoints));
                        setEditing(key);
                      }}
                      style={[styles.total, narrow && styles.narrowTotal]}>
                      <ThemedText type="subtitle">{sums[key]}</ThemedText>
                    </Pressable>
                    {playing && !frozen && (
                      <IconButton
                        icon="+"
                        accessibilityLabel={`Dar 1 ponto a ${name}`}
                        onPress={() => act({ type: 'addPoints', key, delta: 1 })}
                      />
                    )}
                  </View>
                </View>
              );
            })}
            {/* Sem turno, Fechar rodada é a jogada principal e vai para o rodapé (T4). */}
            {playing && turnsOn && (
              <PrimaryButton
                label="Fechar rodada"
                icon="check-circle-outline"
                variant="secondary"
                size="medium"
                onPress={closeRound}
              />
            )}
            {closedRounds(score) > 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                {closedRounds(score)}{' '}
                {closedRounds(score) === 1 ? 'rodada fechada' : 'rodadas fechadas'}
              </ThemedText>
            )}
          </Card>
        )}

        {/* Atalhos de utilitários do preset (RF-10.1) e ajustes durante a partida (RF-10.5). */}
        {playing && (
          <View style={styles.wrapRow}>
            {(config.shortcuts ?? []).map((shortcut) => (
              <PrimaryButton
                key={shortcut}
                label={shortcutLabel(shortcut)}
                icon={UTILITY_ICONS[shortcut]}
                iconPosition="top"
                variant="secondary"
                size="medium"
                style={styles.shortcut}
                onPress={() =>
                  router.push({
                    pathname: SHORTCUT_ROUTES[shortcut],
                    params: {
                      id: String(sessionId),
                      ...(shortcut === 'palavras' && config.groupWords !== undefined
                        ? { grupo: String(config.groupWords) }
                        : {}),
                      // RF-08.12: com a sala online, a palavra é de quem está na vez.
                      ...(shortcut === 'palavras' && holder.player != null
                        ? { vez: String(holder.player) }
                        : {}),
                    },
                  })
                }
              />
            ))}

            {(scoring || turnsOn || config.table?.difference) && (
              <PrimaryButton
                label="Ajustes"
                icon="cog-outline"
                iconPosition="top"
                variant="secondary"
                size="medium"
                style={styles.shortcut}
                onPress={() =>
                  router.push({
                    pathname: '/sessao/[id]/partida-ajustes',
                    params: { id: String(sessionId), matchId: String(matchId) },
                  })
                }
              />
            )}
          </View>
        )}
      </ScrollView>

      {/* Rodapé do jogo (T4): a jogada principal. */}
      <ScreenFooter>
        {!playing ? (
          <PrimaryButton
            label="Voltar ao menu"
            icon={ACTION_ICONS.voltarAoMenu}
            onPress={() => router.back()}
          />
        ) : turnsOn ? (
          <PrimaryButton
            label="Passar a vez"
            icon="arrow-right-circle-outline"
            onPress={requestPass}
          />
        ) : (
          <PrimaryButton label="Fechar rodada" icon="check-circle-outline" onPress={closeRound} />
        )}
      </ScreenFooter>

      {/* "Fulano venceu! Encerrar partida?" (RF-05.7). */}
      <ConfirmDialog
        visible={playing && !!victory && dialog === null && !showHandoff && editing === null}
        title={victoryTitle}
        titleContent={
          victory && victory.length > 0 ? (
            victory.length > 1 ? (
              <>
                Empate entre{' '}
                <InlinePlayerNames names={victory.map(namedScore)} lastSeparator=" e " />. Encerrar
                partida?
              </>
            ) : (
              <>
                <InlinePlayerName {...namedScore(victory[0])} /> venceu! Encerrar partida?
              </>
            )
          ) : undefined
        }
        message={
          allOut
            ? victory.length === 0
              ? 'O último sobrevivente foi eliminado.'
              : 'Todos foram eliminados na mesma rodada.'
            : 'Você pode encerrar agora ou continuar jogando.'
        }
        confirmLabel="Encerrar partida"
        cancelLabel={allOut ? (canUndoRound ? 'Desfazer rodada' : null) : 'Continuar jogando'}
        backdropCancels={!allOut}
        onConfirm={finishOrTieBreak}
        onCancel={() => {
          if (!allOut) act({ type: 'dismissVictory' });
          else if (canUndoRound) undo();
        }}
      />

      {/* Desfazer: um nível só (RF-11.2), com confirmação (RF-11.3). */}
      <UndoDialog
        visible={dialog === 'undo'}
        label={undoText}
        onConfirm={() => {
          setDialog(null);
          undo();
        }}
        onCancel={() => setDialog(null)}
      />

      <ConfirmDialog
        visible={dialog === 'finish'}
        title="Encerrar partida?"
        tone="danger"
        message={
          tied
            ? 'Há empate. O grupo vai decidir o resultado.'
            : scoring
              ? 'O resultado é calculado pelo placar atual.'
              : 'Os valores finais ficarão no histórico.'
        }
        confirmLabel="Encerrar"
        onConfirm={finishOrTieBreak}
        secondaryAction={{
          // RF-05.11: alguém foi embora, acabou o tempo… fica no histórico, fora do ranking.
          label: 'Encerrar sem vencedor',
          icon: ACTION_ICONS.semVencedor,
          // Âmbar: encerra sem registrar resultado (docs/interface.md, "Diálogos").
          variant: 'warning',
          onPress: () => {
            setDialog(null);
            act({ type: 'finish', stopped: true });
          },
        }}
        onCancel={() => setDialog(null)}
      />

      <ConfirmDialog
        visible={conflictingMatch !== null}
        title="Já há uma partida em andamento"
        message="Seu resultado foi mantido. Você pode continuar a outra partida."
        confirmLabel="Abrir partida em andamento"
        cancelLabel="Voltar ao resultado"
        onConfirm={() => {
          if (conflictingMatch === null) return;
          setConflictingMatch(null);
          router.replace({
            pathname: '/sessao/[id]/partida',
            params: { id: String(sessionId), matchId: String(conflictingMatch) },
          });
        }}
        onCancel={() => setConflictingMatch(null)}
      />

      <PassTurnDialog
        visible={playing && dialog === 'pass'}
        scorer={hitKey !== null ? label(hitKey) : null}
        points={config.hitPoints ?? 1}
        holder={holderText}
        next={next?.name ?? ''}
        holderColor={holderColor}
        nextColor={next?.color}
        scorerColor={hitKey === null ? undefined : scoreColors[hitKey]}
        roundToClose={
          lastOfRound
            ? scoring
              ? currentRoundNumber(score)
              : (state.table?.rounds.length ?? 0) + 1
            : null
        }
        onChoose={(choice) => requestRoundAction({ type: 'pass', ...choice })}
        onCancel={() => setDialog(null)}
      />

      {playing &&
        dialog &&
        typeof dialog === 'object' &&
        collect &&
        !dialog.inputs &&
        tableProps && (
          <TableRoundDialog
            {...tableProps}
            cancel={() => setDialog(null)}
            confirm={(inputs) => requestRoundAction({ ...dialog, inputs })}
          />
        )}
      {playing && dialog && typeof dialog === 'object' && (!collect || !!dialog.inputs) && (
        <RoundScoreDialog
          score={scoreAfterHit(state, dialog.type === 'pass' && dialog.hit)}
          allowNegative={config.scoring.allowNegative}
          label={label}
          colors={scoreColors}
          onConfirm={(adjustments) => {
            setDialog(null);
            act({ ...dialog, adjustments });
          }}
          onCancel={() => setDialog(null)}
        />
      )}

      {/* Desempate manual (RF-05.8). */}
      <Modal
        visible={dialog === 'tieBreak'}
        transparent
        animationType="fade"
        onRequestClose={() => setDialog(null)}>
        <View style={styles.modalContainer}>
          <View style={[styles.dialog, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="subtitle">Empate: quem venceu?</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Escolha o vencedor, mantenha o empate ou encerre sem vencedor.
            </ThemedText>
            {(tied ?? []).map((key) => (
              <PrimaryButton
                key={key}
                label={label(key)}
                markerColor={scoreColors[key]}
                icon="trophy-outline"
                size="medium"
                onPress={() => {
                  setDialog(null);
                  act({ type: 'finish', winners: [key] });
                }}
              />
            ))}
            {/* RF-05.8: o grupo também pode manter o empate ou ficar sem vencedor. */}
            <PrimaryButton
              label="Manter empate"
              icon="handshake-outline"
              variant="secondary"
              size="medium"
              onPress={() => {
                setDialog(null);
                act({ type: 'finish', tie: 'draw' });
              }}
            />
            <PrimaryButton
              label="Sem vencedor"
              icon={ACTION_ICONS.semVencedor}
              variant="secondary"
              size="medium"
              onPress={() => {
                setDialog(null);
                act({ type: 'finish', tie: 'none' });
              }}
            />
            <PrimaryButton
              label="Cancelar"
              icon="arrow-left"
              variant="secondary"
              size="medium"
              onPress={() => setDialog(null)}
            />
          </View>
        </View>
      </Modal>

      {/* Digitar os pontos da rodada (RF-05.5). */}
      <Modal
        visible={editing !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setEditing(null)}>
        <View style={styles.modalContainer}>
          <View style={[styles.dialog, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="subtitle">
              Pontos de {editing && <InlinePlayerName {...namedScore(editing)} />} na rodada{' '}
              {currentRoundNumber(score)}
            </ThemedText>
            <TextField
              value={editValue}
              onChangeText={(text) =>
                setEditValue(
                  text.replace(config.scoring.allowNegative ? /[^0-9-]/g : /[^0-9]/g, ''),
                )
              }
              keyboardType="numbers-and-punctuation"
              maxLength={6}
              autoFocus
              selectTextOnFocus
              onSubmitEditing={saveEdit}
              accessibilityLabel="Pontos da rodada"
            />
            <PrimaryButton
              label="Salvar"
              icon={ACTION_ICONS.salvar}
              size="medium"
              onPress={saveEdit}
            />
            <PrimaryButton
              label="Cancelar"
              icon="close"
              variant="secondary"
              size="medium"
              onPress={() => setEditing(null)}
            />
          </View>
        </View>
      </Modal>

      {/* Tela de troca de vez (RF-03.6). */}
      <Modal
        visible={showHandoff}
        animationType="fade"
        onRequestClose={() => setSeenTurn(turnNumber)}>
        <ThemedView style={[styles.center, styles.handoff]}>
          <TurnBanner label="Passe o celular para" name={holderText} slot={holderSlot} />
          <PrimaryButton label="Pronto" icon="check" onPress={() => setSeenTurn(turnNumber)} />
        </ThemedView>
      </Modal>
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
  },
  handoff: {
    padding: Spacing.four,
    gap: Spacing.four,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  turnCard: {
    alignItems: 'stretch',
  },
  turnName: {
    flexShrink: 1,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  // Em tela estreita, o botão que não cabe desce inteiro, sem partir a palavra.
  rules: {
    flexWrap: 'wrap',
  },
  rule: {
    flexGrow: 1,
    flexShrink: 0,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  shortcut: {
    flexGrow: 1,
    flexBasis: '45%',
  },
  // Nome que não cabe ao lado dos botões fica numa linha só dele, em vez de quebrar no meio.
  scoreRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: Spacing.two,
    minHeight: 56,
    paddingVertical: Spacing.one,
  },
  scoreControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginLeft: 'auto',
  },
  playerName: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: 600,
  },
  scoreName: {
    flexGrow: 1,
    flexShrink: 1,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: Spacing.two,
  },
  scoreText: {
    flexShrink: 1,
  },
  total: {
    minWidth: 56,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  narrowGap: {
    columnGap: Spacing.one,
  },
  narrowTotal: {
    minWidth: 44,
  },
  modalContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Radius.panel,
    padding: Spacing.four,
    gap: Spacing.three,
  },
});
