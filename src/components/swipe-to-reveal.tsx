import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const HANDLE = 64;
const BORDER = 1;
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

  // IMP-02.2: medir desde o início evita perder distância quando o navegador
  // entrega vários movimentos com o mesmo timestamp (PanResponder ignora alguns).
  const startX = useRef<number | null>(null);
  const max = Math.max(0, width - HANDLE - 2 * (Spacing.one + BORDER));
  const springBack = () => {
    startX.current = null;
    Animated.spring(offset, { toValue: 0, useNativeDriver: false }).start();
  };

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
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent }) => {
          offset.setValue(0);
          startX.current = nativeEvent.pageX;
        }}
        onResponderStart={({ nativeEvent }) => {
          if (nativeEvent.touches.length > 1) springBack();
        }}
        onResponderMove={({ nativeEvent }) => {
          if (startX.current === null) return;
          offset.setValue(Math.min(max, Math.max(0, nativeEvent.pageX - startX.current)));
        }}
        onResponderRelease={({ nativeEvent }) => {
          const start = startX.current;
          if (start !== null && max > 0 && nativeEvent.pageX - start >= max * THRESHOLD) {
            startX.current = null;
            offset.setValue(0);
            setReveals((n) => n + 1);
          } else {
            springBack();
          }
        }}
        onResponderTerminate={springBack}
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
    borderWidth: BORDER,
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
