import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { PlayerColorMark } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { ordinal } from '@/domain/placement';
import { moveItem } from '@/domain/session';
import { useTheme } from '@/hooks/use-theme';

const ROW = 64;
const SLOT = ROW + Spacing.two;
const SCROLL_EDGE = 48;
const SCROLL_SPEED = 720;

type Props = {
  items: string[];
  /** Índices de `items`, do 1º ao último lugar. */
  order: number[];
  colors?: (string | undefined)[];
  onChange: (order: number[]) => void;
  /** Só dispara ao soltar a alça ou ao mover uma posição pelo teclado ou leitor de tela. */
  onCommit?: (order: number[]) => void;
  scroll?: { header: ReactNode; contentStyle: StyleProp<ViewStyle> };
};

type Drag = {
  item: number;
  startY: number;
  pointerY: number;
  startTop: number;
  order: number[];
  startOffset: number;
  offset: number;
  viewportTop?: number;
  lastFrame?: number;
};

/**
 * TOP-03.1 e ORD-03.1: lista que se ordena arrastando a alça de cada item. Só a alça captura o gesto, para a
 * tela continuar rolando no resto. Leitor de tela e teclado movem uma posição por vez.
 */
export function ReorderableList({ items, order, colors, onChange, onCommit, scroll }: Props) {
  const theme = useTheme();
  const [tops] = useState(() =>
    items.map((_, item) => new Animated.Value(order.indexOf(item) * SLOT)),
  );
  const [dragging, setDragging] = useState<number | null>(null);
  // Mover no DOM o item que está sob o dedo cancelaria o toque: a ordem de leitura só muda ao soltar.
  const [rendered, setRendered] = useState(order);
  const drag = useRef<Drag | null>(null);
  const viewport = useRef<ComponentRef<typeof ScrollView>>(null);
  const metrics = useRef({ height: 0, contentHeight: 0, offset: 0 });
  const frame = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  const animateTop = (item: number, place: number) =>
    Animated.timing(tops[item], {
      toValue: place * SLOT,
      duration: 120,
      useNativeDriver: false,
    }).start();

  const settle = (next: number[], previous: number[], except?: number) =>
    next.forEach((item, place) => {
      if (item !== except && item !== previous[place]) animateTop(item, place);
    });

  const move = (current: Drag) => {
    const wanted =
      current.startTop + current.pointerY - current.startY + current.offset - current.startOffset;
    const top = Math.min((items.length - 1) * SLOT, Math.max(0, wanted));
    tops[current.item].setValue(top);
    const to = Math.round(top / SLOT);
    const from = current.order.indexOf(current.item);
    if (from === to) return;
    const previous = current.order;
    current.order = moveItem(previous, from, to);
    onChange(current.order);
    settle(current.order, previous, current.item);
  };

  // ORD-03.1: a borda continua rolando com o dedo parado. O deslocamento da lista entra no cálculo da alça.
  const scrollFrame = (time: number) => {
    frame.current = null;
    const current = drag.current;
    const view = viewport.current;
    const { height, contentHeight } = metrics.current;
    if (!view || current?.viewportTop === undefined || height === 0 || contentHeight <= height)
      return;

    const y = current.pointerY - current.viewportTop;
    const direction = y < SCROLL_EDGE ? -1 : y > height - SCROLL_EDGE ? 1 : 0;
    const elapsed = Math.min(32, time - (current.lastFrame ?? time - 16));
    const offset = Math.max(
      0,
      Math.min(
        contentHeight - height,
        current.offset + (direction * SCROLL_SPEED * elapsed) / 1000,
      ),
    );
    if (offset === current.offset) {
      current.lastFrame = undefined;
      return;
    }

    current.lastFrame = time;
    current.offset = offset;
    metrics.current.offset = offset;
    view.scrollTo({ y: offset, animated: false });
    move(current);
    frame.current = requestAnimationFrame(scrollFrame);
  };

  const scheduleScroll = () => {
    if (viewport.current && frame.current === null)
      frame.current = requestAnimationFrame(scrollFrame);
  };

  const step = (item: number, delta: number) => {
    const place = order.indexOf(item) + delta;
    if (place < 0 || place >= items.length) return;
    const next = moveItem(order, order.indexOf(item), place);
    onChange(next);
    onCommit?.(next);
    setRendered(next);
    settle(next, order);
  };

  const release = () => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    setDragging(null);
    setRendered(current.order);
    animateTop(current.item, current.order.indexOf(current.item));
    onCommit?.(current.order);
  };

  const list = (
    <View style={{ height: items.length * SLOT - Spacing.two }}>
      {rendered.map((item) => {
        const place = order.indexOf(item);
        const active = dragging === item;
        return (
          <Animated.View
            key={item}
            style={[
              styles.row,
              {
                top: tops[item],
                backgroundColor: theme.backgroundElement,
                borderColor: active ? theme.accent : theme.border,
              },
              active && styles.active,
            ]}>
            <View style={[styles.place, { backgroundColor: theme.accent }]}>
              <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                {ordinal(place + 1)}
              </ThemedText>
            </View>
            {colors && <PlayerColorMark color={colors[item]} />}
            <ThemedText style={styles.text} numberOfLines={2} maxFontSizeMultiplier={1.2}>
              {items[item]}
            </ThemedText>
            <View
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={`${items[item]}, ${ordinal(place + 1)} lugar`}
              accessibilityHint="Arraste para mudar a posição"
              accessibilityActions={[
                { name: 'increment', label: 'Subir' },
                { name: 'decrement', label: 'Descer' },
              ]}
              onAccessibilityAction={(e) =>
                step(item, e.nativeEvent.actionName === 'increment' ? -1 : 1)
              }
              {...(Platform.OS === 'web' && {
                focusable: true,
                onKeyDown: (event: object) => {
                  const e = event as unknown as KeyboardEvent;
                  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                  e.preventDefault();
                  step(item, e.key === 'ArrowUp' ? -1 : 1);
                },
                // Leitor de tela no celular: clique sem ponteiro sobe uma posição.
                onClick: (event: object) => {
                  if ((event as unknown as MouseEvent).detail === 0) step(item, -1);
                },
              })}
              onStartShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={({ nativeEvent }) => {
                tops[item].stopAnimation();
                const { offset } = metrics.current;
                const current: Drag = {
                  item,
                  startY: nativeEvent.pageY,
                  pointerY: nativeEvent.pageY,
                  startTop: place * SLOT,
                  order,
                  startOffset: offset,
                  offset,
                };
                drag.current = current;
                viewport.current?.getNativeScrollRef()?.measure((_x, _y, _w, _h, _pageX, pageY) => {
                  if (drag.current !== current) return;
                  current.viewportTop = pageY;
                  if (current.pointerY !== current.startY) scheduleScroll();
                });
                setDragging(item);
                // Impede a rolagem nativa de tomar o gesto (Android e iOS).
                return true;
              }}
              onResponderStart={({ nativeEvent }) => {
                if (nativeEvent.touches.length > 1) release();
              }}
              onResponderMove={({ nativeEvent }) => {
                const current = drag.current;
                if (!current) return;
                current.pointerY = nativeEvent.pageY;
                move(current);
                scheduleScroll();
              }}
              onResponderRelease={release}
              onResponderTerminate={release}
              style={styles.handle}>
              <MaterialCommunityIcons
                name="drag-horizontal-variant"
                size={32}
                color={theme.textSecondary}
                aria-hidden
              />
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
  if (!scroll) return list;

  return (
    <ScrollView
      ref={viewport}
      contentContainerStyle={scroll.contentStyle}
      scrollEventThrottle={16}
      onScroll={({ nativeEvent }) => {
        metrics.current.offset = nativeEvent.contentOffset.y;
      }}
      onLayout={({ nativeEvent }) => {
        metrics.current.height = nativeEvent.layout.height;
      }}
      onContentSizeChange={(_width, height) => {
        metrics.current.contentHeight = height;
      }}>
      {scroll.header}
      {list}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: ROW,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingLeft: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 2,
    // Na web, arrastar não seleciona o texto nem abre o balão do toque longo.
    userSelect: 'none',
    ...(Platform.OS === 'web' && ({ WebkitTouchCallout: 'none' } as object)),
  },
  active: {
    zIndex: 1,
    elevation: 4,
  },
  place: {
    minWidth: 40,
    minHeight: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
  },
  handle: {
    width: ROW,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' && ({ touchAction: 'none' } as object)),
  },
});
