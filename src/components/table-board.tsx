import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { ConfirmDialog } from './confirm-dialog';
import { PrimaryButton } from './primary-button';
import { RoundPenalty, RoundResultCard, RoundResultControl } from './round-result-card';
import { Stepper } from './stepper';
import { TextField } from './text-field';
import { IconButton } from './icon-button';
import { ThemedText } from './themed-text';
import { Card } from '@/components/card';
import { Spacing } from '@/constants/theme';
import {
  owners,
  roundInputs,
  settleTable,
  field,
  type TableConfig,
  type ComponentState,
  type Values,
  type CounterConfig,
} from '@/domain/table';
import { type MatchAction } from '@/domain/match';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  config: TableConfig;
  state: ComponentState;
  teams: number;
  label: (k: string) => string;
};
export function TableBoard({
  config,
  state,
  teams,
  label,
  act,
  playing,
}: Props & { act: (action: MatchAction) => void; playing: boolean }) {
  const theme = useTheme();
  const [history, show] = useState(false);
  const counters = config.components.filter((c): c is CounterConfig => c.kind === 'counter');
  return (
    <Card>
      <ThemedText type="smallBold">
        {playing ? 'Rodada ' + (state.rounds.length + 1) : 'Valores finais'}
      </ThemedText>
      {(['player', 'team', 'table'] as const).map((scope) => {
        const group = counters.filter((c) => c.scope === scope);
        if (!group.length) return null;
        const keys = owners(scope, { ...state, eliminated: [] }, teams);
        return (
          <View key={scope} style={styles.group}>
            {keys.map((key) => {
              const out = state.eliminated.includes(key);
              return (
                <View key={key} style={[styles.entry, { borderColor: theme.border }]}>
                  <ThemedText type="smallBold">
                    {label(key)}
                    {out ? ' · Eliminado' : ''}
                  </ThemedText>
                  <View style={styles.row}>
                    {group.map((c) => {
                      const value = state.values[c.id][key];
                      return (
                        <View key={c.id} style={styles.cell}>
                          <ThemedText type="small" themeColor="textSecondary">
                            {c.name}
                          </ThemedText>
                          {playing && !out ? (
                            <Stepper
                              compact
                              min={c.min}
                              max={c.max}
                              step={c.step}
                              label={c.name.toLowerCase() + ' de ' + label(key)}
                              value={value}
                              onChange={(v) =>
                                act({
                                  type: 'counter',
                                  id: c.id,
                                  key,
                                  direction: v > value ? 1 : -1,
                                })
                              }
                            />
                          ) : (
                            <ThemedText type="subtitle">{value}</ThemedText>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })}
            {group
              .filter((c) => c.sum)
              .map((c) => (
                <ThemedText key={c.id} type="smallBold">
                  Soma · {c.name} ·{' '}
                  {owners(scope, state, teams).reduce((sum, k) => sum + state.values[c.id][k], 0)}
                </ThemedText>
              ))}
          </View>
        );
      })}
      {state.rounds.length > 0 && (
        <PrimaryButton
          label="Rodadas"
          icon="table"
          variant="secondary"
          size="medium"
          onPress={() => show(true)}
        />
      )}
      {history && (
        <ConfirmDialog
          visible
          title="Rodadas"
          confirmLabel="Voltar"
          cancelLabel={null}
          onConfirm={() => show(false)}
          onCancel={() => show(false)}>
          {[...state.rounds].reverse().map((r, i) => (
            <View key={i} style={styles.group}>
              <ThemedText type="smallBold">Rodada {state.rounds.length - i}</ThemedText>
              {config.components.map((c) =>
                Object.entries(r.values[c.id] ?? {}).map(([k, value]) => {
                  const delta = r.changes[c.id]?.[k];
                  return (
                    <ThemedText key={c.id + k} type="small">
                      {label(k)} · {c.name} {value}
                      {delta !== undefined && !('reset' in c && c.reset)
                        ? ' (' + (delta > 0 ? '+' : '') + delta + ')'
                        : ''}
                    </ThemedText>
                  );
                }),
              )}
              {r.eliminated.length > 0 && (
                <ThemedText>Eliminados · {r.eliminated.map(label).join(', ')}</ThemedText>
              )}
            </View>
          ))}
        </ConfirmDialog>
      )}
    </Card>
  );
}

export function TableRoundDialog({
  config,
  state,
  teams,
  label,
  color,
  confirm,
  cancel,
}: Props & {
  color: (key: string) => string | undefined;
  confirm: (v: Values) => void;
  cancel: () => void;
}) {
  const fields = roundInputs(config);
  const [draft, set] = useState<Record<string, Record<string, string>>>(() =>
    Object.fromEntries(
      fields.map((c) => [
        c.id,
        Object.fromEntries(
          owners(c.scope, state, teams).map((k) => [
            k,
            String(Math.max(c.min, Math.min(c.max, 0))),
          ]),
        ),
      ]),
    ),
  );
  const inputs: Values = Object.fromEntries(
    Object.entries(draft).map(([id, row]) => [
      id,
      Object.fromEntries(
        Object.entries(row).map(([key, text]) => [key, /^-?\d+$/.test(text) ? Number(text) : NaN]),
      ),
    ]),
  );
  const preview = settleTable(config, state, teams, inputs);
  const d = config.difference?.automatic ? config.difference : undefined;
  return (
    <ConfirmDialog
      visible
      title="Fechar rodada?"
      confirmDisabled={!preview}
      confirmLabel="Fechar rodada"
      onConfirm={() => {
        if (preview) confirm(inputs);
      }}
      onCancel={cancel}>
      {(['player', 'team', 'table'] as const).map((scope) => {
        const group = fields.filter((c) => c.scope === scope);
        if (!group.length) return null;
        return owners(scope, state, teams).map((k) => (
          <RoundResultCard key={k} name={label(k)} color={color(k)} showMark={k !== 'table'}>
            {group.map((c) => {
              const text = draft[c.id]?.[k] ?? '';
              const value = inputs[c.id]?.[k];
              const valid = Number.isInteger(value) && value >= c.min && value <= c.max;
              const inputLabel = c.name.toLowerCase() + ' de ' + label(k);
              const update = (next: string) =>
                set((prev) => ({ ...prev, [c.id]: { ...prev[c.id], [k]: next } }));
              const diff = d?.input === c.id ? d : null;
              const source = diff ? field(config, diff.source) : undefined;
              const target = diff ? field(config, diff.target) : undefined;
              const before = diff ? state.values[diff.target][k] : undefined;
              const after = diff ? preview?.values[diff.target][k] : undefined;
              return (
                <View key={c.id} style={styles.resultField}>
                  {diff && source && (
                    <ThemedText type="small">
                      {source.name}: {state.values[diff.source][k]}
                    </ThemedText>
                  )}
                  <RoundResultControl label={c.name}>
                    <View style={styles.resultControls}>
                      <IconButton
                        icon="−"
                        accessibilityLabel={'Diminuir ' + inputLabel}
                        disabled={!valid || value <= c.min}
                        onPress={() => update(String(value - 1))}
                      />
                      <TextField
                        value={text}
                        accessibilityLabel={inputLabel}
                        keyboardType={c.min < 0 ? 'numbers-and-punctuation' : 'number-pad'}
                        selectTextOnFocus
                        invalid={!valid}
                        onChangeText={update}
                        style={styles.resultInput}
                      />
                      <IconButton
                        icon="+"
                        accessibilityLabel={'Aumentar ' + inputLabel}
                        disabled={!valid || value >= c.max}
                        onPress={() => update(String(value + 1))}
                      />
                    </View>
                  </RoundResultControl>
                  {!valid && (
                    <ThemedText type="small" themeColor="danger">
                      Informe um número inteiro de {c.min} a {c.max}.
                    </ThemedText>
                  )}
                  {target && before !== undefined && after !== undefined && (
                    <RoundPenalty
                      name={target.name}
                      before={before}
                      after={after}
                      penalty={before - after}
                    />
                  )}
                </View>
              );
            })}
          </RoundResultCard>
        ));
      })}
    </ConfirmDialog>
  );
}
const styles = StyleSheet.create({
  resultField: { gap: Spacing.two },
  resultControls: { flexDirection: 'row', gap: Spacing.one, alignItems: 'center' },
  resultInput: { width: 72, paddingHorizontal: Spacing.one, textAlign: 'center' },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.one,
  },
  entry: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two, gap: Spacing.one },
  group: { gap: Spacing.two, marginBottom: Spacing.two },
  cell: { alignItems: 'center', flexGrow: 1 },
});
