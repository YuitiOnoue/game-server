import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Polygon, Text as SvgText } from 'react-native-svg';

import { Fonts, PlayerColors } from '@/constants/theme';
import { targetRotation } from '@/domain/wheel';
import { useTheme } from '@/hooks/use-theme';

export const SPIN_DURATION_MS = 2500;
const SIZE = 300;
const C = SIZE / 2;
const R = C - 4;
/** Cores de jogador escuras o bastante para o texto branco (RNF-06, RNF-11). */
const COLORS = PlayerColors.fill;
const MAX_LABEL = 12;

function point(angle: number, radius: number) {
  const rad = (angle * Math.PI) / 180;
  return `${C + radius * Math.sin(rad)} ${C - radius * Math.cos(rad)}`;
}

function slicePath(index: number, count: number) {
  const a0 = (index * 360) / count;
  const a1 = ((index + 1) * 360) / count;
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${C} ${C} L ${point(a0, R)} A ${R} ${R} 0 ${large} 1 ${point(a1, R)} Z`;
}

function shortLabel(text: string) {
  return text.length > MAX_LABEL ? `${text.slice(0, MAX_LABEL - 1)}…` : text;
}

/** Fatias com a cor de cada jogador; as outras opções usam as cores do disco. */
export function wheelFills(
  options: readonly { id?: number }[],
  slots: Readonly<Partial<Record<number, number>>>,
): (string | undefined)[] {
  return options.map(({ id }) => {
    if (id === undefined) return undefined;
    const slot = slots[id];
    return slot === undefined ? PlayerColors.neutralFill : COLORS[slot % COLORS.length];
  });
}

/**
 * Disco da roleta (RF-06.3). Cada vez que `spin.key` muda, gira algumas voltas e para
 * com a opção `spin.index` sob o ponteiro, em `SPIN_DURATION_MS`.
 */
export function Wheel({
  options,
  fills,
  spin,
}: {
  options: readonly string[];
  fills?: readonly (string | undefined)[];
  /** `still` já nasce parado na opção, para quem chega depois do giro. */
  spin: { key: number; index: number; still?: boolean } | null;
}) {
  const theme = useTheme();
  const rotation = useSharedValue(0);
  const count = options.length;

  useEffect(() => {
    if (!spin || count === 0) return;
    const target = targetRotation(rotation.value, spin.index, count);
    if (spin.still) {
      rotation.value = target;
      return;
    }
    rotation.value = withTiming(target, {
      duration: SPIN_DURATION_MS,
      easing: Easing.out(Easing.cubic),
    });
    // Só um giro por `key`: as opções mudam junto com ele.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spin?.key]);

  const animated = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));

  return (
    <View style={styles.container} accessibilityLabel={`Roleta com ${count} opções`}>
      <Animated.View style={[styles.disc, animated]}>
        <Svg width={SIZE} height={SIZE}>
          {count === 1 ? (
            <Circle cx={C} cy={C} r={R} fill={fills?.[0] ?? COLORS[0]} />
          ) : (
            options.map((_, i) => (
              <Path
                key={i}
                d={slicePath(i, count)}
                fill={fills?.[i] ?? COLORS[i % COLORS.length]}
              />
            ))
          )}
          {options.map((option, i) => {
            const center = ((i + 0.5) * 360) / count;
            // Na metade esquerda, o texto gira para o outro lado para não ficar de ponta-cabeça.
            const left = center > 180;
            return (
              <SvgText
                key={`t${i}`}
                x={left ? C - R * 0.58 : C + R * 0.58}
                y={C}
                fontFamily={Fonts.app}
                fill="#FFFFFF"
                fontSize={count > 12 ? 12 : 16}
                fontWeight="600"
                textAnchor="middle"
                alignmentBaseline="middle"
                transform={`rotate(${left ? center + 90 : center - 90} ${C} ${C})`}>
                {shortLabel(option)}
              </SvgText>
            );
          })}
          <Circle cx={C} cy={C} r={14} fill={theme.background} />
        </Svg>
      </Animated.View>
      {/* Ponteiro fixo no topo. */}
      <Svg width={36} height={30} style={styles.pointer}>
        <Polygon points="0,0 36,0 18,30" fill={theme.text} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: SIZE,
    height: SIZE + 10,
    alignSelf: 'center',
    alignItems: 'center',
  },
  disc: {
    marginTop: 10,
    width: SIZE,
    height: SIZE,
  },
  pointer: {
    position: 'absolute',
    top: 0,
  },
});
