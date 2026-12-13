import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { CheckboxRow } from '@/components/checkbox-row';
import { DurationStepper } from '@/components/duration-stepper';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { MatchConfig } from '@/domain/match';
import { UTILITY_SHORTCUTS, type StartOrder, type UtilityShortcut } from '@/domain/preset';
import type { ScoreBy, TieBreak, WinCondition } from '@/domain/scoring';
import type { MatchTimer } from '@/domain/timer';
import { DEFAULT_ORDER_VIEW, hasTurns, type OrderView, type TurnUnit } from '@/domain/turns';
import { useTheme } from '@/hooks/use-theme';

type EndType = WinCondition['end']['type'];

const TURN_UNITS: SegmentOption<TurnUnit>[] = [
  { value: 'player', label: 'Jogador', description: 'Cada pessoa joga na sua vez.' },
  {
    value: 'team',
    label: 'Time',
    description: 'Os times se alternam; qualquer pessoa do time pode jogar.',
  },
  {
    value: 'teamRotation',
    label: 'Time com rodízio',
    description: 'Os times se alternam e, dentro do time, cada pessoa tem sua vez.',
  },
  {
    value: 'none',
    label: 'Sem turno',
    description: 'A partida não mostra de quem é a vez: só o placar.',
  },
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
const ORDER: SegmentOption<StartOrder>[] = [
  {
    value: 'list',
    label: 'Ordem da lista',
    description: 'A ordem da tela Jogadores ou a dos times do último sorteio.',
  },
  { value: 'shuffle', label: 'Sortear', description: 'O app sorteia a ordem ao começar.' },
];
/** Como a partida mostra a ordem dos turnos (RF-03.9). */
export const ORDER_VIEW_OPTIONS: SegmentOption<OrderView>[] = [
  { value: 'next', label: 'Próximo', description: 'Mostra quem tem a vez em seguida.' },
  { value: 'all', label: 'Todos', description: 'Mostra a ordem inteira, a partir da vez atual.' },
  { value: 'hidden', label: 'Ocultar', description: 'Mostra só de quem é a vez.' },
];
const ON_EXPIRE: SegmentOption<MatchTimer['onExpire']>[] = [
  { value: 'alert', label: 'Só avisar' },
  { value: 'pass', label: 'Avisar e passar a vez' },
];

export const MAX_END_VALUE = 9999;

const DEFAULT_TIMER: MatchTimer = {
  seconds: 60,
  onExpire: 'alert',
  alert: { vibrate: true, sound: true },
};

/** Estado do formulário da partida. A meta fica como texto enquanto é digitada. */
export type MatchForm = {
  turnUnit: TurnUnit;
  reverse: boolean;
  skip: boolean;
  eliminate: boolean;
  order: StartOrder;
  orderView: OrderView;
  scoreBy: ScoreBy;
  allowNegative: boolean;
  adjustOnClose: boolean;
  winner: WinCondition['winner'];
  endType: EndType;
  endValue: string;
  tie: TieBreak;
  timerOn: boolean;
  timer: MatchTimer;
  /** Perguntar se acertou ao passar a vez (RF-05.12). */
  hitOn: boolean;
  hitPoints: number;
  /** Oferecer fechar a rodada na última vez (RF-03.10). */
  offerCloseRound: boolean;
  shortcuts: UtilityShortcut[];
};

export const MAX_HIT_POINTS = 99;

/**
 * Dá para perguntar se acertou (RF-05.12)? Na vez por time com placar por jogador
 * não há a quem dar o ponto.
 */
export const canAskHit = (form: Pick<MatchForm, 'turnUnit' | 'scoreBy'>) =>
  hasTurns(form.turnUnit) && !(form.turnUnit === 'team' && form.scoreBy === 'player');

/** Formulário a partir de uma configuração (partida livre ou preset, RF-10.4). */
export function formFromConfig(match: MatchConfig, order: StartOrder): MatchForm {
  const end = match.scoring.win.end;
  return {
    turnUnit: match.turnUnit,
    reverse: match.rules.reverse,
    skip: match.rules.skip,
    eliminate: match.rules.eliminate,
    order,
    orderView: match.orderView ?? DEFAULT_ORDER_VIEW,
    scoreBy: match.scoring.by,
    adjustOnClose: !!match.adjustOnClose,
    allowNegative: match.scoring.allowNegative,
    winner: match.scoring.win.winner,
    endType: end.type,
    endValue:
      end.type === 'score' ? String(end.target) : end.type === 'rounds' ? String(end.count) : '12',
    tie: match.scoring.tie,
    timerOn: !!match.timer,
    timer: match.timer ?? DEFAULT_TIMER,
    hitOn: !!match.hitPoints,
    hitPoints: match.hitPoints ?? 1,
    offerCloseRound: !!match.offerCloseRound,
    shortcuts: match.shortcuts ?? [],
  };
}

/** Meta digitada é válida? (1 a 9999; não se aplica ao fim manual). */
export function endValueOf(form: Pick<MatchForm, 'endType' | 'endValue'>): number | null {
  if (form.endType === 'manual') return 0;
  const value = Number.parseInt(form.endValue, 10);
  return Number.isInteger(value) && value >= 1 && value <= MAX_END_VALUE ? value : null;
}

/** Fim da partida a partir do tipo e da meta digitada (RF-05.3). */
export function endOf(type: EndType, value: number): WinCondition['end'] {
  if (type === 'score') return { type: 'score', target: value };
  if (type === 'rounds') return { type: 'rounds', count: value };
  return { type: 'manual' };
}

/** Configuração da partida a partir do formulário. */
export function configFromForm(form: MatchForm): MatchConfig {
  // Sem turno (RF-03.8): sem regras de turno nem timer por turno.
  const turns = hasTurns(form.turnUnit);
  return {
    turnUnit: form.turnUnit,
    rules: turns
      ? { reverse: form.reverse, skip: form.skip, eliminate: form.eliminate }
      : { reverse: false, skip: false, eliminate: false },
    scoring: {
      by: form.scoreBy,
      allowNegative: form.allowNegative,
      tie: form.tie,
      win: { winner: form.winner, end: endOf(form.endType, endValueOf(form) ?? 1) },
    },
    ...(turns && form.timerOn ? { timer: form.timer } : {}),
    ...(turns && form.orderView !== DEFAULT_ORDER_VIEW ? { orderView: form.orderView } : {}),
    ...(canAskHit(form) && form.hitOn ? { hitPoints: form.hitPoints } : {}),
    ...(form.adjustOnClose ? { adjustOnClose: true } : {}),
    ...(turns && form.offerCloseRound ? { offerCloseRound: true } : {}),
    shortcuts: form.shortcuts,
  };
}

export function RoundAdjustmentOption({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <>
      <CheckboxRow
        label="Alterar pontuação ao fechar rodada"
        checked={checked}
        onChange={onChange}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Você também pode ajustar os pontos durante a rodada.
      </ThemedText>
    </>
  );
}

type MatchConfigFormProps = {
  value: MatchForm;
  onChange: (form: MatchForm) => void;
};

/**
 * Configuração da partida (RF-03, RF-04.6, RF-05) e atalhos de utilitários (RF-10.1).
 * Usado em "Nova partida" e no editor de presets.
 */
export function MatchConfigForm({ value: form, onChange }: MatchConfigFormProps) {
  const theme = useTheme();
  const update = (changes: Partial<MatchForm>) => onChange({ ...form, ...changes });
  const updateTimer = (changes: Partial<MatchTimer>) =>
    update({ timer: { ...form.timer, ...changes } });
  const endValue = endValueOf(form);
  const turns = hasTurns(form.turnUnit);

  const section = (title: string, children: ReactNode) => (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {children}
    </View>
  );

  return (
    <>
      {section(
        'De quem é a vez',
        <>
          <SegmentedControl
            options={TURN_UNITS}
            value={form.turnUnit}
            onChange={(turnUnit) => update({ turnUnit })}
            accessibilityLabel="Unidade do turno"
            label="Quem joga"
            wrap
          />
          {turns && (
            <SegmentedControl
              options={ORDER}
              value={form.order}
              onChange={(order) => update({ order })}
              accessibilityLabel="Ordem inicial"
              label="Quem começa"
            />
          )}
          {turns && (
            <SegmentedControl
              options={ORDER_VIEW_OPTIONS}
              value={form.orderView}
              onChange={(orderView) => update({ orderView })}
              accessibilityLabel="Mostrar a ordem"
              label="Mostrar a ordem"
            />
          )}
        </>,
      )}

      {turns &&
        section(
          'Regras de turno',
          <>
            <CheckboxRow
              label="Inverter sentido"
              checked={form.reverse}
              onChange={(reverse) => update({ reverse })}
            />
            <CheckboxRow
              label="Pular a vez"
              checked={form.skip}
              onChange={(skip) => update({ skip })}
            />
            <CheckboxRow
              label="Eliminar"
              checked={form.eliminate}
              onChange={(eliminate) => update({ eliminate })}
            />
          </>,
        )}

      {/* Timer por turno (RF-04.1, RF-04.3, RF-04.6): recomeça a cada vez. */}
      {turns &&
        section(
          'Timer por turno',
          <>
            <CheckboxRow
              label="Usar timer por turno"
              checked={form.timerOn}
              onChange={(timerOn) => update({ timerOn })}
            />
            {form.timerOn && (
              <>
                <DurationStepper
                  value={form.timer.seconds}
                  onChange={(seconds) => updateTimer({ seconds })}
                  label="tempo de cada turno"
                />
                <SegmentedControl
                  options={ON_EXPIRE}
                  value={form.timer.onExpire}
                  onChange={(onExpire) => updateTimer({ onExpire })}
                  accessibilityLabel="Ao zerar o tempo"
                  label="Ao zerar o tempo"
                  wrap
                />
                <CheckboxRow
                  label="Vibrar ao zerar"
                  checked={form.timer.alert.vibrate}
                  onChange={(vibrate) => updateTimer({ alert: { ...form.timer.alert, vibrate } })}
                />
                <CheckboxRow
                  label="Bipe ao zerar"
                  checked={form.timer.alert.sound}
                  onChange={(sound) => updateTimer({ alert: { ...form.timer.alert, sound } })}
                />
              </>
            )}
          </>,
        )}

      {/* Ao passar a vez (RF-05.12, RF-03.10): perguntar se acertou e fechar a rodada. */}
      {turns &&
        section(
          'Ao passar a vez',
          <>
            {canAskHit(form) && (
              <CheckboxRow
                label="Perguntar se acertou"
                checked={form.hitOn}
                onChange={(hitOn) => update({ hitOn })}
              />
            )}
            {canAskHit(form) && form.hitOn && (
              <View style={styles.stepperRow}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.grow}>
                  Pontos por acerto
                </ThemedText>
                <Stepper
                  value={form.hitPoints}
                  min={1}
                  max={MAX_HIT_POINTS}
                  onChange={(hitPoints) => update({ hitPoints })}
                  label="pontos por acerto"
                />
              </View>
            )}
            <CheckboxRow
              label="Oferecer fechar a rodada quando todos jogarem"
              checked={form.offerCloseRound}
              onChange={(offerCloseRound) => update({ offerCloseRound })}
            />
          </>,
        )}

      {section(
        'Placar',
        <>
          <SegmentedControl
            options={SCORE_BY}
            value={form.scoreBy}
            onChange={(scoreBy) => update({ scoreBy })}
            accessibilityLabel="Pontuação"
          />
          <CheckboxRow
            label="Permitir pontuação negativa"
            checked={form.allowNegative}
            onChange={(allowNegative) => update({ allowNegative })}
          />
          <RoundAdjustmentOption
            checked={form.adjustOnClose}
            onChange={(adjustOnClose) => update({ adjustOnClose })}
          />
        </>,
      )}

      {section(
        'Condição de vitória',
        <>
          <SegmentedControl
            options={WINNER}
            value={form.winner}
            onChange={(winner) => update({ winner })}
            accessibilityLabel="Quem vence"
            label="Quem vence"
          />
          <SegmentedControl
            options={END}
            value={form.endType}
            onChange={(endType) => update({ endType })}
            accessibilityLabel="Quando a partida acaba"
            label="Quando acaba"
            wrap
          />
          {form.endType !== 'manual' && (
            <TextField
              value={form.endValue}
              onChangeText={(text) => update({ endValue: text.replace(/[^0-9]/g, '') })}
              keyboardType="number-pad"
              maxLength={4}
              invalid={endValue === null}
              accessibilityLabel={
                form.endType === 'score' ? 'Pontos para acabar' : 'Número de rodadas'
              }
              placeholder={form.endType === 'score' ? 'Pontos' : 'Rodadas'}
            />
          )}
          <ThemedText type="small" themeColor="textSecondary">
            {form.endType === 'score'
              ? `A partida acaba quando alguém chega a ${endValue ?? 'X'} pontos.`
              : form.endType === 'rounds'
                ? 'A partida acaba ao fechar a última rodada.'
                : 'O grupo encerra a partida quando quiser.'}
          </ThemedText>
        </>,
      )}

      {section(
        'Empate',
        <SegmentedControl
          options={TIE}
          value={form.tie}
          onChange={(tie) => update({ tie })}
          accessibilityLabel="Empate"
        />,
      )}

      {/* Utilitários habilitados viram atalhos na tela da partida (RF-10.1). */}
      {section(
        'Atalhos na partida',
        <>
          {UTILITY_SHORTCUTS.map((shortcut) => (
            <CheckboxRow
              key={shortcut.value}
              label={shortcut.label}
              checked={form.shortcuts.includes(shortcut.value)}
              onChange={(checked) =>
                update({
                  shortcuts: UTILITY_SHORTCUTS.map((s) => s.value).filter((s) =>
                    s === shortcut.value ? checked : form.shortcuts.includes(s),
                  ),
                })
              }
            />
          ))}
        </>,
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
});
