import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type HostInstance } from 'react-native';

import { Fonts, PlayerColors, ResultImageColors, Spacing } from '@/constants/theme';

/** Largura do desenho; a imagem sai com 1080 pixels. */
export const RESULT_IMAGE_WIDTH = 360;
export const RESULT_IMAGE_SCALE = 3;
/** Mais comprida que isso (2000 pixels), a imagem fica pequena demais na conversa. */
const MAX_HEIGHT = 2000 / RESULT_IMAGE_SCALE;

type ImagePlayer = { name: string; cor?: number };

export type ResultImageContent = {
  game: string;
  title: string;
  highlights: { label: string; value: string; player: ImagePlayer }[];
  /** No lugar dos destaques, quando não há nenhum. */
  noHighlights: string;
  items: { text: string; from?: ImagePlayer; to?: ImagePlayer; detail: string }[];
  scores?: { player: ImagePlayer; points: number }[];
  /** Todos os itens da partida, inclusive os que não estão em `items`. */
  total: number;
  more: (count: number) => string;
};

/**
 * Moldura da imagem de resultado de um jogo online (FRA-05.4). É desenhada fora da tela, tira os
 * últimos itens até caber na altura máxima e avisa quando está pronta para virar imagem.
 */
export function ResultImage({
  content: { game, title, highlights, noHighlights, scores, items, total, more },
  onReady,
}: {
  content: ResultImageContent;
  onReady: (view: HostInstance, height: number) => void;
}) {
  const view = useRef<HostInstance>(null);
  const done = useRef(false);
  const [count, setCount] = useState(items.length);

  const measure = (height: number) => {
    if (height > MAX_HEIGHT && count > 1) {
      setCount(count - 1);
    } else if (!done.current && view.current) {
      done.current = true;
      onReady(view.current, height);
    }
  };

  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.offscreen}>
      <View
        ref={view}
        collapsable={false}
        style={styles.image}
        onLayout={(event) => measure(event.nativeEvent.layout.height)}>
        <Line style={styles.game}>{game}</Line>
        <Line style={styles.title}>{title}</Line>
        {highlights.length === 0 ? (
          <Line style={styles.noHighlights}>{noHighlights}</Line>
        ) : (
          <View style={styles.highlights}>
            {highlights.map(({ label, value, player }) => (
              <View key={label} style={styles.highlight}>
                <Line style={styles.highlightLabel}>{label}</Line>
                <Line style={styles.highlightValue}>{value}</Line>
                <Line style={styles.highlightPlayer}>
                  <Name player={player} />
                </Line>
              </View>
            ))}
          </View>
        )}
        {scores && (
          <View>
            <Line style={styles.highlightLabel}>Placar final</Line>
            <View style={styles.scoreboard}>
              {scores.map(({ player, points }, index) => (
                <View key={index} style={styles.score}>
                  <Line style={styles.scoreName} numberOfLines={1}>
                    <Name player={player} />
                  </Line>
                  <Line style={styles.small}>{points}</Line>
                </View>
              ))}
            </View>
          </View>
        )}
        {items.slice(0, count).map(({ text, from, to, detail }, index) => (
          <View key={index} style={styles.item}>
            <Line style={styles.itemText}>“{text}”</Line>
            {from && to && (
              <Line style={styles.small}>
                <Name player={from} /> escreveu para <Name player={to} />
              </Line>
            )}
            <Line style={styles.small} numberOfLines={scores ? 8 : undefined}>
              {detail}
            </Line>
          </View>
        ))}
        {total > count && (
          <View style={styles.item}>
            <Line style={styles.small}>{more(total - count)}</Line>
          </View>
        )}
        <View style={styles.footer}>
          <AppIcon />
          <Line style={styles.small}>Auxiliar de Jogos</Line>
        </View>
      </View>
    </View>
  );
}

/** O dado do ícone do app, em formas: um arquivo de imagem sai borrado na web. */
function AppIcon() {
  return (
    <View style={styles.icon}>
      <View style={styles.die}>
        {[
          styles.topLeft,
          styles.topRight,
          styles.center,
          styles.bottomLeft,
          styles.bottomRight,
        ].map((position, index) => (
          <View key={index} style={[styles.pip, position]} />
        ))}
      </View>
    </View>
  );
}

/** O tamanho da letra do aparelho não pode mudar a imagem. */
function Line({
  style,
  children,
  numberOfLines,
}: {
  style: object;
  children: ReactNode;
  numberOfLines?: number;
}) {
  return (
    <Text allowFontScaling={false} style={[styles.text, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

function Name({ player: { name, cor } }: { player: ImagePlayer }) {
  const colors = PlayerColors.line.dark;
  return (
    <Text style={styles.name}>
      <Text
        style={{
          color: cor === undefined ? ResultImageColors.textSecondary : colors[cor % colors.length],
        }}>
        ●{'\u00a0'}
      </Text>
      {name}
    </Text>
  );
}

const styles = StyleSheet.create({
  scoreboard: { flexDirection: 'row', flexWrap: 'wrap' },
  score: { width: '50%', flexDirection: 'row', gap: Spacing.one, paddingRight: Spacing.two },
  scoreName: { flex: 1, fontSize: 10, lineHeight: 14 },
  offscreen: { position: 'absolute', top: 0, left: -10_000, width: RESULT_IMAGE_WIDTH },
  image: {
    width: RESULT_IMAGE_WIDTH,
    padding: Spacing.four,
    backgroundColor: ResultImageColors.background,
  },
  text: {
    color: ResultImageColors.text,
    fontFamily: Fonts.app,
    fontWeight: 500,
    fontSize: 11,
    lineHeight: 15,
  },
  game: { color: ResultImageColors.game, fontSize: 12, lineHeight: 16, fontWeight: 600 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: 600, marginBottom: Spacing.three },
  highlights: { flexDirection: 'row', gap: Spacing.two, marginBottom: Spacing.two },
  highlight: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: ResultImageColors.highlight,
  },
  highlightLabel: { color: ResultImageColors.highlightLabel, fontSize: 10, lineHeight: 14 },
  highlightValue: {
    color: ResultImageColors.highlightValue,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: 600,
  },
  highlightPlayer: { fontSize: 12, lineHeight: 16 },
  noHighlights: { color: ResultImageColors.textSecondary, marginBottom: Spacing.three },
  item: { paddingVertical: 9, borderTopWidth: 1, borderColor: ResultImageColors.line },
  itemText: { fontSize: 14, lineHeight: 18, fontWeight: 600, marginBottom: Spacing.one },
  small: { color: ResultImageColors.textSecondary, fontSize: 10, lineHeight: 14 },
  name: { color: ResultImageColors.text, fontWeight: 600 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginTop: Spacing.two },
  icon: {
    width: 20,
    height: 20,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ResultImageColors.icon,
  },
  die: {
    width: 12,
    height: 12,
    borderRadius: 3,
    backgroundColor: ResultImageColors.text,
    transform: [{ rotate: '-12deg' }],
  },
  pip: {
    position: 'absolute',
    width: 2.5,
    height: 2.5,
    borderRadius: 1.25,
    backgroundColor: ResultImageColors.icon,
  },
  topLeft: { top: 2, left: 2 },
  topRight: { top: 2, right: 2 },
  center: { top: 4.75, left: 4.75 },
  bottomLeft: { bottom: 2, left: 2 },
  bottomRight: { bottom: 2, right: 2 },
});
