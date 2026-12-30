import { useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type ViewInstance,
} from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { InlinePlayerNames } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Fonts, PlayerColors, Spacing } from '@/constants/theme';
import type { ScoreKey } from '@/domain/scoring';
import { overlapOffsets, type ScoreTimeline } from '@/domain/timeline';
import { useTheme } from '@/hooks/use-theme';

/** Passando de 8, o gráfico mostra só os primeiros colocados e a tabela mostra todos. */
export const MAX_SERIES = PlayerColors.line.light.length;

const HEIGHT = 220;
const PAD = { top: 12, bottom: 24, left: 36 };
/** Espaço à direita para o nome no fim da linha (só com até 4 linhas). */
const LABEL_SPACE = 76;
const MAX_DIRECT_LABELS = 4;

export type ChartSeries = { key: ScoreKey; name: string; color: string };

/**
 * Gráfico de linhas do total acumulado por rodada (RF-05.10). Tocar no gráfico
 * escolhe a rodada mais próxima e mostra os totais dela acima do gráfico.
 */
export function ScoreChart({
  timeline,
  series,
}: {
  timeline: ScoreTimeline;
  series: readonly ChartSeries[];
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);

  // Quando a paleta se repete, diferencie as linhas da mesma cor pelo traço.
  const colorCounts = new Map<string, number>();
  const dashes = series.map(({ color }) => {
    const count = colorCounts.get(color) ?? 0;
    colorCounts.set(color, count + 1);
    return count > 0 ? [count * 3, 3] : undefined;
  });

  const directLabels = series.length <= MAX_DIRECT_LABELS;
  const right = directLabels ? LABEL_SPACE : 12;
  const plotWidth = Math.max(1, width - PAD.left - right);
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  // Ponto 0 = início; ponto i = fim da rodada i.
  const steps = timeline.rounds.length;
  const values = (key: ScoreKey) => [
    timeline.start[key],
    ...timeline.rounds.map((r) => r.totals[key]),
  ];
  const span = timeline.max - timeline.min || 1;
  const x = (i: number) => PAD.left + (steps === 0 ? 0 : (i / steps) * plotWidth);
  const y = (v: number) => PAD.top + ((timeline.max - v) / span) * plotHeight;
  // Linhas com o mesmo total no mesmo ponto ficam lado a lado, sem esconder ninguém.
  const offsets = overlapOffsets(series.map((s) => values(s.key)));
  const sy = (seriesIndex: number, i: number) =>
    y(values(series[seriesIndex].key)[i]) + offsets[seriesIndex][i];

  // Rótulos do eixo X: no máximo uns 6, sempre com o último.
  const every = Math.max(1, Math.ceil(steps / 6));
  const xTicks = Array.from({ length: steps + 1 }, (_, i) => i).filter(
    (i) => i === steps || i % every === 0,
  );
  const yTicks = [...new Set([timeline.max, timeline.min, ...(timeline.min < 0 ? [0] : [])])];

  const area = useRef<ViewInstance>(null);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const pick = (localX: number) => {
    if (!Number.isFinite(localX)) return;
    const i = Math.round(((localX - PAD.left) / plotWidth) * steps);
    setSelected(Math.min(steps, Math.max(0, i)));
  };
  // Na web o toque não traz `locationX`: calcula pela posição na janela.
  const onPress = (e: GestureResponderEvent) => {
    const { locationX, pageX } = e.nativeEvent;
    if (Number.isFinite(locationX)) return pick(locationX);
    area.current?.measureInWindow((left) => pick(pageX - left));
  };

  const readout =
    selected === null
      ? null
      : series.map((s) => ({
          name: `${s.name} ${values(s.key)[selected]}`,
          color: s.color,
        }));

  // Nomes no fim das linhas, afastados para não se sobreporem.
  const labelY = new Map<ScoreKey, number>();
  if (directLabels) {
    const sorted = [...series].sort((a, b) => y(values(a.key)[steps]) - y(values(b.key)[steps]));
    let last = -Infinity;
    for (const s of sorted) {
      const wanted = Math.max(y(values(s.key)[steps]) + 4, last + 14);
      labelY.set(s.key, wanted);
      last = wanted;
    }
  }

  return (
    <View style={styles.container}>
      <ThemedText type="small" themeColor="textSecondary" accessibilityLiveRegion="polite">
        {readout ? (
          <>
            {selected === 0 ? 'Início' : `Rodada ${selected}`}:{' '}
            <InlinePlayerNames names={readout} separator=" · " />
          </>
        ) : (
          'Toque no gráfico para ver os totais de uma rodada.'
        )}
      </ThemedText>
      <Pressable
        ref={area}
        onLayout={onLayout}
        onPress={onPress}
        accessibilityLabel="Gráfico da evolução do placar. A tabela abaixo traz os mesmos valores."
        style={{ height: HEIGHT }}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            {yTicks.map((v) => (
              <Line
                key={`g${v}`}
                x1={PAD.left}
                x2={PAD.left + plotWidth}
                y1={y(v)}
                y2={y(v)}
                stroke={theme.border}
                strokeWidth={1}
              />
            ))}
            {yTicks.map((v) => (
              <SvgText
                fontFamily={Fonts.app}
                key={`y${v}`}
                x={PAD.left - 6}
                y={y(v) + 4}
                fontSize={11}
                fill={theme.textSecondary}
                textAnchor="end">
                {v}
              </SvgText>
            ))}
            {xTicks.map((i) => (
              <SvgText
                fontFamily={Fonts.app}
                key={`x${i}`}
                x={x(i)}
                y={HEIGHT - 6}
                fontSize={11}
                fill={theme.textSecondary}
                textAnchor={i === 0 ? 'start' : 'middle'}>
                {i === 0 ? 'Início' : `R${i}`}
              </SvgText>
            ))}
            {selected !== null && (
              <Line
                x1={x(selected)}
                x2={x(selected)}
                y1={PAD.top}
                y2={PAD.top + plotHeight}
                stroke={theme.textSecondary}
                strokeWidth={1}
              />
            )}
            {series.map((s, si) => (
              <Polyline
                key={s.key}
                points={values(s.key)
                  .map((_, i) => `${x(i)},${sy(si, i)}`)
                  .join(' ')}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={dashes[si]}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
            {selected !== null &&
              series.map((s, si) => (
                <Circle
                  key={`m${s.key}`}
                  cx={x(selected)}
                  cy={sy(si, selected)}
                  r={4}
                  fill={s.color}
                  stroke={theme.backgroundElement}
                  strokeWidth={2}
                />
              ))}
            {directLabels &&
              series.map((s) => (
                <SvgText
                  fontFamily={Fonts.app}
                  key={`l${s.key}`}
                  x={x(steps) + 6}
                  y={labelY.get(s.key)}
                  fontSize={12}
                  fill={theme.text}>
                  {s.name.length > 10 ? `${s.name.slice(0, 9)}…` : s.name}
                </SvgText>
              ))}
          </Svg>
        )}
      </Pressable>
      {/* Legenda: a cor nunca é a única pista de quem é quem. */}
      <View style={styles.legend}>
        {series.map((s, i) => {
          const swatchWidth = dashes[i] ? 28 : 14;
          return (
            <View key={s.key} style={styles.legendItem}>
              <Svg width={swatchWidth} height={4} aria-hidden>
                <Line
                  x1={0}
                  x2={swatchWidth}
                  y1={2}
                  y2={2}
                  stroke={s.color}
                  strokeWidth={4}
                  strokeDasharray={dashes[i]}
                />
              </Svg>
              <ThemedText type="small">{s.name}</ThemedText>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
