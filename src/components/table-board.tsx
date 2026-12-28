import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { ConfirmDialog } from './confirm-dialog';
import { PrimaryButton } from './primary-button';
import { Stepper } from './stepper';
import { ThemedText } from './themed-text';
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
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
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
    </View>
  );
}

export function TableRoundDialog({
  config,
  state,
  teams,
  label,
  confirm,
  cancel,
}: Props & { confirm: (v: Values) => void; cancel: () => void }) {
  const fields = roundInputs(config);
  const [draft, set] = useState<Values>(() =>
    Object.fromEntries(
      fields.map((c) => [
        c.id,
        Object.fromEntries(
          owners(c.scope, state, teams).map((k) => [k, Math.max(c.min, Math.min(c.max, 0))]),
        ),
      ]),
    ),
  );
  const preview = settleTable(config, state, teams, draft);
  const d = config.difference;
  return (
    <ConfirmDialog
      visible
      title={'Fechar a rodada ' + (state.rounds.length + 1) + '?'}
      confirmDisabled={!preview}
      confirmLabel="Confirmar resultados"
      onConfirm={() => confirm(draft)}
      onCancel={cancel}>
      {fields.map((c) => (
        <View key={c.id} style={styles.group}>
          <ThemedText type="smallBold">{c.name}</ThemedText>
          {owners(c.scope, state, teams).map((k) => {
            const value = draft[c.id]?.[k] ?? 0;
            const diff = d?.input === c.id ? d : null;
            const bet = diff ? state.values[diff.source][k] : 0;
            return (
              <View key={k} style={styles.group}>
                <View style={styles.row}>
                  <ThemedText>{label(k)}</ThemedText>
                  <Stepper
                    compact
                    label={c.name.toLowerCase() + ' de ' + label(k)}
                    value={value}
                    min={c.min}
                    max={c.max}
                    onChange={(v) =>
                      set((prev) => ({ ...prev, [c.id]: { ...prev[c.id], [k]: v } }))
                    }
                  />
                </View>
                {diff && preview && (
                  <ThemedText type="small">
                    {field(config, diff.source)?.name} {bet} · desconto {Math.abs(bet - value)} ·{' '}
                    {field(config, diff.target)?.name} {preview.values[diff.target][k]}
                  </ThemedText>
                )}
              </View>
            );
          })}
        </View>
      ))}
      {!preview && (
        <ThemedText themeColor="danger">
          Os participantes mudaram. Cancele e abra novamente.
        </ThemedText>
      )}
    </ConfirmDialog>
  );
}
const styles = StyleSheet.create({
  card: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.two },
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
