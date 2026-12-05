import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { DurationStepper } from '@/components/duration-stepper';
import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { applyMatchAction, MatchError, startMatch } from '@/db/matches-repository';
import { players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { useLastDraw } from '@/db/use-last-draw';
import { matchSetupErrorMessage, needsTeams, type MatchConfig } from '@/domain/match';
import type { ScoreBy, TieBreak, WinCondition } from '@/domain/scoring';
import type { MatchTimer } from '@/domain/timer';
import type { TurnUnit } from '@/domain/turns';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

type EndType = WinCondition['end']['type'];

const TURN_UNITS: SegmentOption<TurnUnit>[] = [
  { value: 'player', label: 'Jogador' },
  { value: 'team', label: 'Time' },
  { value: 'teamRotation', label: 'Time com rodízio' },
];
const SCORE_BY: SegmentOption<ScoreBy>[] = [
  { value: 'player', label: 'Por jogador' },
  { value: 'team', label: 'Por time' },
];
const WINNER: SegmentOption<WinCondition['winner']>[] = [
  { value: 'highest', label: 'Maior vence' },
  { value: 'lowest', label: 'Menor vence' },
];
const END: SegmentOption<EndType>[] = [
  { value: 'score', label: 'Ao atingir pontos' },
  { value: 'rounds', label: 'Nº de rodadas' },
  { value: 'manual', label: 'Manual' },
];
const TIE: SegmentOption<TieBreak>[] = [
  { value: 'draw', label: 'Registrar empate' },
  { value: 'manual', label: 'Grupo decide' },
];
const ORDER: SegmentOption<'list' | 'shuffle'>[] = [
  { value: 'list', label: 'Ordem da lista' },
  { value: 'shuffle', label: 'Sortear' },
];

const ON_EXPIRE: SegmentOption<MatchTimer['onExpire']>[] = [
  { value: 'alert', label: 'Só avisar' },
  { value: 'pass', label: 'Avisar e passar a vez' },
];

const MAX_TARGET = 9999;

/**
 * Configurar e iniciar uma partida (RF-01.3, RF-03, RF-05).
 * Suposição até a Fase 3 (presets): a configuração é avulsa, feita a cada partida.
 */
export default function NewMatchScreen() {
  const bottomInset = useBottomInsetPadding();
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const lastDraw = useLastDraw(db, sessionId);
  const teams = (lastDraw?.teams ?? [])
    .map((team) => team.map((m) => m.playerId))
    .filter((team) => team.length > 0);
  const hasTeams = teams.length >= 2;

  const [turnUnit, setTurnUnit] = useState<TurnUnit>('player');
  const [reverse, setReverse] = useState(false);
  const [skip, setSkip] = useState(false);
  const [eliminate, setEliminate] = useState(false);
  const [order, setOrder] = useState<'list' | 'shuffle'>('list');
  const [scoreBy, setScoreBy] = useState<ScoreBy>('player');
  const [allowNegative, setAllowNegative] = useState(false);
  const [winner, setWinner] = useState<WinCondition['winner']>('highest');
  const [endType, setEndType] = useState<EndType>('score');
  const [endValue, setEndValue] = useState('12');
  const [tie, setTie] = useState<TieBreak>('draw');
  const [timerOn, setTimerOn] = useState(false);
  const [timer, setTimer] = useState<MatchTimer>({
    seconds: 60,
    onExpire: 'alert',
    alert: { vibrate: true, sound: true },
  });
  const updateTimer = (changes: Partial<MatchTimer>) => setTimer((t) => ({ ...t, ...changes }));
  const [error, setError] = useState<string | null>(null);

  const parsedEnd = Number.parseInt(endValue, 10);
  const endValid =
    endType === 'manual' || (Number.isInteger(parsedEnd) && parsedEnd >= 1 && parsedEnd <= MAX_TARGET);

  const config: MatchConfig = {
    turnUnit,
    rules: { reverse, skip, eliminate },
    scoring: {
      by: scoreBy,
      allowNegative,
      tie,
      win: {
        winner,
        end:
          endType === 'score'
            ? { type: 'score', target: parsedEnd }
            : endType === 'rounds'
              ? { type: 'rounds', count: parsedEnd }
              : { type: 'manual' },
      },
    },
    ...(timerOn ? { timer } : {}),
  };
  const blockedByTeams = needsTeams(config) && !hasTeams;

  const start = () => {
    try {
      const matchId = startMatch(db, sessionId, {
        config,
        players: players.map((p) => p.id),
        teams: needsTeams(config) ? teams : [],
      });
      // Ordem via sorteio (RF-03.4). Fica no desfazer, como os demais sorteios (RF-11.1).
      if (order === 'shuffle') applyMatchAction(db, matchId, { type: 'shuffleOrder', random: Math.random });
      router.replace({
        pathname: '/sessao/[id]/partida',
        params: { id: String(sessionId), matchId: String(matchId) },
      });
    } catch (e) {
      if (e instanceof MatchError) {
        setError(
          e.code === 'alreadyPlaying'
            ? 'Já existe uma partida em andamento nesta sessão.'
            : matchSetupErrorMessage[e.code],
        );
        return;
      }
      throw e;
    }
  };

  const section = (title: string, children: ReactNode) => (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </View>
  );

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        {section(
          'De quem é a vez',
          <>
            <SegmentedControl
              options={TURN_UNITS}
              value={turnUnit}
              onChange={setTurnUnit}
              accessibilityLabel="Unidade do turno"
              wrap
            />
            <SegmentedControl
              options={ORDER}
              value={order}
              onChange={setOrder}
              accessibilityLabel="Ordem inicial"
            />
            <ThemedText type="small" themeColor="textSecondary">
              A ordem da lista é a da tela Jogadores ou a dos times do último sorteio.
            </ThemedText>
          </>,
        )}

        {section(
          'Regras de turno',
          <>
            <CheckboxRow label="Inverter sentido" checked={reverse} onChange={setReverse} />
            <CheckboxRow label="Pular a vez" checked={skip} onChange={setSkip} />
            <CheckboxRow label="Eliminar" checked={eliminate} onChange={setEliminate} />
          </>,
        )}

        {/* Timer por turno (RF-04.1, RF-04.3, RF-04.6): recomeça a cada vez. */}
        {section(
          'Timer por turno',
          <>
            <CheckboxRow label="Usar timer por turno" checked={timerOn} onChange={setTimerOn} />
            {timerOn && (
              <>
                <DurationStepper
                  value={timer.seconds}
                  onChange={(seconds) => updateTimer({ seconds })}
                  label="tempo de cada turno"
                />
                <SegmentedControl
                  options={ON_EXPIRE}
                  value={timer.onExpire}
                  onChange={(onExpire) => updateTimer({ onExpire })}
                  accessibilityLabel="Ao zerar o tempo"
                  wrap
                />
                <CheckboxRow
                  label="Vibrar ao zerar"
                  checked={timer.alert.vibrate}
                  onChange={(vibrate) => updateTimer({ alert: { ...timer.alert, vibrate } })}
                />
                <CheckboxRow
                  label="Bipe ao zerar"
                  checked={timer.alert.sound}
                  onChange={(sound) => updateTimer({ alert: { ...timer.alert, sound } })}
                />
              </>
            )}
          </>,
        )}

        {section(
          'Placar',
          <>
            <SegmentedControl
              options={SCORE_BY}
              value={scoreBy}
              onChange={setScoreBy}
              accessibilityLabel="Pontuação"
            />
            <CheckboxRow
              label="Permitir pontuação negativa"
              checked={allowNegative}
              onChange={setAllowNegative}
            />
          </>,
        )}

        {section(
          'Condição de vitória',
          <>
            <SegmentedControl
              options={WINNER}
              value={winner}
              onChange={setWinner}
              accessibilityLabel="Quem vence"
            />
            <SegmentedControl
              options={END}
              value={endType}
              onChange={setEndType}
              accessibilityLabel="Quando a partida acaba"
              wrap
            />
            {endType !== 'manual' && (
              <TextField
                value={endValue}
                onChangeText={(text) => setEndValue(text.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                maxLength={4}
                invalid={!endValid}
                accessibilityLabel={endType === 'score' ? 'Pontos para acabar' : 'Número de rodadas'}
                placeholder={endType === 'score' ? 'Pontos' : 'Rodadas'}
              />
            )}
            <ThemedText type="small" themeColor="textSecondary">
              {endType === 'score'
                ? `A partida acaba quando alguém chega a ${endValid ? parsedEnd : 'X'} pontos.`
                : endType === 'rounds'
                  ? 'A partida acaba ao fechar a última rodada.'
                  : 'O grupo encerra a partida quando quiser.'}
            </ThemedText>
          </>,
        )}

        {section(
          'Empate',
          <SegmentedControl options={TIE} value={tie} onChange={setTie} accessibilityLabel="Empate" />,
        )}

        {blockedByTeams && (
          <ThemedText themeColor="danger">{matchSetupErrorMessage.needsTeams}</ThemedText>
        )}
        {error && <ThemedText themeColor="danger">{error}</ThemedText>}

        <PrimaryButton
          label="Começar partida"
          disabled={blockedByTeams || !endValid || players.length === 0}
          onPress={start}
        />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
});
