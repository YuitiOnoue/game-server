import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View, type ViewInstance } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const HANDLE = 64;
const BORDER = 1;
/** Fração do trilho que precisa ser percorrida para revelar. */
const THRESHOLD = 0.85;

type SwipeToRevealProps = {
  label?: string;
  /** Nome da ação para o leitor de tela (toque duplo). */
  actionLabel?: string;
  hint?: string;
  /** Trilho apagado e sem efeito, ex.: antes de a pessoa ver o segredo. */
  disabled?: boolean;
  onReveal: () => void;
};

/**
 * Confirmação à prova de toque acidental (IMP-02.2, IMP-09.1, RF-08.8): é preciso
 * arrastar a alça até o fim do trilho. Um toque não faz nada. Leitores de tela usam a
 * ação `actionLabel` (toque duplo).
 */
export function SwipeToReveal({
  label = 'Deslize para revelar',
  actionLabel = 'Revelar',
  hint = 'Arraste até o fim para revelar',
  disabled = false,
  onReveal,
}: SwipeToRevealProps) {
  const theme = useTheme();
  // Na web, o toque longo no trilho não abre o menu do navegador (RF-08.8).
  const track = useRef<ViewInstance>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = track.current as unknown as HTMLElement | null;
    if (!node?.addEventListener) return;
    const block = (event: Event) => event.preventDefault();
    node.addEventListener('contextmenu', block);
    return () => node.removeEventListener('contextmenu', block);
  }, []);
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
      ref={track}
      testID="swipe-track"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      accessibilityActions={disabled ? [] : [{ name: 'activate', label: actionLabel }]}
      onAccessibilityAction={(e) =>
        !disabled && e.nativeEvent.actionName === 'activate' && onReveal()
      }
      // Na web, o leitor de tela e o teclado não mandam "activate": o trilho recebe foco
      // e Enter ou Espaço confirmam, como no botão que ele substitui (RF-08.8). Tecla
      // segurada não repete. O leitor de tela no celular (VoiceOver no Safari) manda só um
      // clique sem ponteiro (detail 0); clique de mouse ou dedo no trilho não confirma.
      {...(Platform.OS === 'web' && {
        focusable: true,
        onKeyDown: (event: object) => {
          const e = event as unknown as KeyboardEvent;
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          if (!e.repeat && !disabled) setReveals((n) => n + 1);
        },
        onClick: (event: object) => {
          if (!disabled && (event as unknown as MouseEvent).detail === 0) setReveals((n) => n + 1);
        },
      })}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        styles.track,
        { backgroundColor: theme.backgroundElement, borderColor: theme.border },
        disabled && styles.disabled,
      ]}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.label}>
        {label} →
      </ThemedText>
      <Animated.View
        testID="swipe-handle"
        onStartShouldSetResponder={() => !disabled}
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
    // Na web: arrastar não seleciona texto nem abre o balão do toque longo (RF-08.8).
    ...(Platform.OS === 'web' &&
      ({
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      } as object)),
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    position: 'absolute',
    // Começa depois da alça parada, para um rótulo longo não ficar por baixo dela.
    left: HANDLE + Spacing.one,
    right: Spacing.two,
    textAlign: 'center',
    fontSize: 16,
  },
  handle: {
    width: HANDLE,
    height: HANDLE - Spacing.one,
    borderRadius: (HANDLE - Spacing.one) / 2,
    alignItems: 'center',
    justifyContent: 'center',
    // Na web: impede seleção de texto ao arrastar com o mouse e a rolagem ao arrastar
    // com o dedo.
    userSelect: 'none',
    ...(Platform.OS === 'web' && ({ touchAction: 'none' } as object)),
  },
});
