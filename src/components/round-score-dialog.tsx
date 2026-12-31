import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { IconButton } from '@/components/icon-button';
import { PlayerColorMark } from '@/components/player-color-mark';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { currentRoundNumber, totals, type ScoreKey, type ScoreSheet } from '@/domain/scoring';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  score: ScoreSheet;
  allowNegative: boolean;
  label: (key: ScoreKey) => string;
  colors: Record<ScoreKey, string>;
  onConfirm: (adjustments?: Record<ScoreKey, number>) => void;
  onCancel: () => void;
};

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** RF-05.13: só as diferenças ficam no rascunho. Cancelar descarta o rascunho inteiro. */
export function RoundScoreDialog({
  score,
  allowNegative,
  label,
  colors,
  onConfirm,
  onCancel,
}: Props) {
  const theme = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 370 || fontScale > 1.15;
  const [draft, setDraft] = useState<Record<ScoreKey, string>>({});
  const sums = totals(score);
  const rows = score.competitors
    .filter((key) => !score.frozen.includes(key))
    .map((key) => {
      const text = draft[key] ?? '0';
      const delta = Number(text);
      const total = sums[key] + delta;
      const invalid =
        !Number.isSafeInteger(delta) ||
        !Number.isSafeInteger(total) ||
        (!allowNegative && total < 0);
      return { key, name: label(key), text, delta, total, invalid };
    });
  return (
    <ConfirmDialog
      visible
      title={`Fechar a rodada ${currentRoundNumber(score)}?`}
      message="O placar já inclui esta rodada. Só some ou desconte o que falta."
      confirmLabel="Confirmar e fechar"
      confirmDisabled={rows.some((row) => row.invalid)}
      onConfirm={() =>
        onConfirm(
          Object.fromEntries(
            rows.filter((row) => row.delta !== 0).map((row) => [row.key, row.delta]),
          ),
        )
      }
      secondaryAction={{ label: 'Fechar sem alterar pontos', onPress: () => onConfirm() }}
      onCancel={onCancel}>
      <View>
        {!narrow && (
          <View style={styles.row}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.name}>
              Placar atual
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.heading}>
              Ajuste
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.total}>
              Total
            </ThemedText>
          </View>
        )}
        {rows.map(({ key, name, text, delta, total, invalid }) => {
          const update = (value: string) => setDraft((prev) => ({ ...prev, [key]: value }));
          const step = (by: number) => update(signed((delta || 0) + by));
          return (
            <View key={key} style={[styles.entry, { borderColor: theme.border }]}>
              <View style={[styles.row, narrow && styles.wrap]}>
                <View style={[styles.scoreName, narrow ? styles.full : styles.name]}>
                  <PlayerColorMark color={colors[key]} />
                  <View style={[styles.name, narrow && styles.nameRow]}>
                    <ThemedText type="smallBold" style={styles.player}>
                      {name}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {sums[key]} {Math.abs(sums[key]) === 1 ? 'pt' : 'pts'}
                    </ThemedText>
                  </View>
                </View>
                <View style={styles.controls}>
                  <IconButton
                    icon="−"
                    accessibilityLabel={`Diminuir ajuste de ${name}`}
                    onPress={() => step(-1)}
                  />
                  <TextField
                    accessibilityLabel={`Ajuste de ${name}`}
                    keyboardType="numbers-and-punctuation"
                    selectTextOnFocus
                    value={text}
                    invalid={invalid}
                    style={styles.input}
                    onChangeText={(value) => {
                      if (/^[+-]?[0-9]*$/.test(value)) update(value);
                    }}
                    onBlur={() => {
                      if (Number.isSafeInteger(delta)) update(signed(delta));
                    }}
                  />
                  <IconButton
                    icon="+"
                    accessibilityLabel={`Aumentar ajuste de ${name}`}
                    onPress={() => step(1)}
                  />
                </View>
                <ThemedText
                  type="smallBold"
                  accessibilityLiveRegion="polite"
                  style={styles.total}
                  accessibilityLabel={`Total de ${name}: ${Number.isSafeInteger(total) ? total : 'inválido'}`}>
                  {narrow ? 'Total ' : ''}
                  {Number.isSafeInteger(total) ? total : '—'}
                </ThemedText>
              </View>
              {invalid && (
                <ThemedText type="small" themeColor="danger">
                  {total < 0
                    ? 'O total não pode ficar abaixo de zero.'
                    : 'Informe um número inteiro válido.'}
                </ThemedText>
              )}
            </View>
          );
        })}
      </View>
    </ConfirmDialog>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.one,
  },
  entry: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.two,
    gap: Spacing.one,
  },
  wrap: { flexWrap: 'wrap' },
  full: { width: '100%' },
  nameRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  name: { flex: 1 },
  scoreName: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  player: { flexShrink: 1 },
  heading: { width: 156, textAlign: 'center' },
  controls: { width: 156, flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    paddingHorizontal: Spacing.one,
    textAlign: 'center',
  },
  total: { width: 58, textAlign: 'right' },
});
