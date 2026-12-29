import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { TableEditor } from './table-editor';
import { CheckboxRow } from '@/components/checkbox-row';
import { DurationStepper } from '@/components/duration-stepper';
import { SegmentedControl, type SegmentOption } from '@/components/segmented-control';
import { Stepper } from '@/components/stepper';
import { TextField } from '@/components/text-field';
import { WordsSource } from '@/components/words-source';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { canAskHit, endValueOf, MAX_HIT_POINTS, type MatchForm } from '@/domain/match-form';

import { UTILITY_SHORTCUTS, type StartOrder } from '@/domain/preset';
import type { ScoreBy, TieBreak, WinCondition } from '@/domain/scoring';
import type { MatchTimer } from '@/domain/timer';
import { hasTurns, type OrderView, type TurnUnit } from '@/domain/turns';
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
    description: 'Os times se alternam e os jogadores de cada time se revezam.',
  },
  {
    value: 'none',
    label: 'Sem turno',
    description: 'O grupo controla a vez.',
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
 * Usado ao começar uma partida e no editor de presets.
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
      {section('Componentes da mesa', <TableEditor form={form} onChange={onChange} />)}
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
            {form.table?.score !== false && canAskHit(form) && (
              <CheckboxRow
                label="Perguntar se acertou"
                checked={form.hitOn}
                onChange={(hitOn) => update({ hitOn })}
              />
            )}
            {form.table?.score !== false && canAskHit(form) && form.hitOn && (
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
              label="Perguntar se quer fechar a rodada após todos jogarem"
              checked={form.offerCloseRound}
              onChange={(offerCloseRound) => update({ offerCloseRound })}
            />
          </>,
        )}

      {form.table?.score !== false && (
        <>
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
        </>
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
          {form.shortcuts.includes('palavras') && (
            <WordsSource
              groupWords={form.groupWords}
              onChange={(groupWords) => update({ groupWords })}
            />
          )}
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
