import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const HANDLE = 64;
/** Fração do trilho que precisa ser percorrida para revelar. */
const THRESHOLD = 0.85;

type SwipeToRevealProps = {
  label?: string;
  onReveal: () => void;
};

/**
 * Confirmação à prova de toque acidental (IMP-02.2, IMP-09.1): é preciso arrastar
 * a alça até o fim do trilho. Um toque não revela nada. Leitores de tela usam a
 * ação "Revelar".
 */
export function SwipeToReveal({ label = 'Deslize para revelar', onReveal }: SwipeToRevealProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [offset] = useState(() => new Animated.Value(0));
  // Cada arraste completo incrementa o contador; o efeito chama `onReveal`.
  const [reveals, setReveals] = useState(0);
  const reveal = useEffectEvent(onReveal);
  useEffect(() => {
    if (reveals > 0) reveal();
  }, [reveals]);

  // Recriado só quando a largura do trilho muda, nunca no meio de um arraste.
  const responder = useMemo(() => {
    const max = Math.max(0, width - HANDLE);
    const springBack = () =>
      Animated.spring(offset, { toValue: 0, useNativeDriver: false }).start();
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => offset.setValue(Math.min(max, Math.max(0, g.dx))),
      onPanResponderRelease: (_, g) => {
        if (max > 0 && g.dx >= max * THRESHOLD) {
          offset.setValue(0);
          setReveals((n) => n + 1);
          return;
        }
        springBack();
      },
      onPanResponderTerminate: springBack,
    });
  }, [offset, width]);

  return (
    <View
      testID="swipe-track"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityHint="Arraste até o fim para revelar"
      accessibilityActions={[{ name: 'activate', label: 'Revelar' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && onReveal()}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        styles.track,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
      ]}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.label}>
        {label} →
      </ThemedText>
      <Animated.View
        testID="swipe-handle"
        {...responder.panHandlers}
        style={[
          styles.handle,
          { backgroundColor: theme.accent, transform: [{ translateX: offset }] },
        ]}>
        <ThemedText type="subtitle" style={{ color: theme.onAccent }}>
          »
        </ThemedText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    height: HANDLE + Spacing.two,
    borderRadius: (HANDLE + Spacing.two) / 2,
    borderWidth: 1,
    padding: Spacing.one,
    justifyContent: 'center',
  },
  label: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 16,
  },
  handle: {
    width: HANDLE,
    height: HANDLE - Spacing.one,
    borderRadius: (HANDLE - Spacing.one) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    // Na web: impede seleção de texto ao arrastar com o mouse.
    userSelect: 'none',
  },
});
