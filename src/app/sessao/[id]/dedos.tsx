import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Vibration,
  View,
  type GestureResponderEvent,
  type ViewInstance,
} from 'react-native';

import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { PlayerColors, Radius, Spacing } from '@/constants/theme';
import {
  fingersChanged,
  fingersTick,
  HOLD_MS,
  holdProgress,
  INITIAL_FINGERS,
  type FingersState,
} from '@/domain/fingers';
import { useTheme } from '@/hooks/use-theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const CIRCLE = 96;
/** Cores dos círculos, uma por dedo, em ordem de chegada: as cores de jogador (RNF-11). */
const COLORS = PlayerColors.fill;

type Finger = { x: number; y: number; color: string };

/**
 * Dedos na tela (RF-13): cada dedo ganha um círculo; com 2 ou mais dedos parados por
 * 3 segundos, o app numera os dedos em ordem aleatória e vibra. O resultado fica
 * travado até "Jogar de novo" (RF-13.7) e não vai para o histórico (RF-13.8).
 */
export default function FingersScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const area = useRef<ViewInstance>(null);
  const offset = useRef({ x: 0, y: 0 });
  const [fingers, setFingers] = useState<Record<string, Finger>>({});
  const [state, setState] = useState<FingersState>(INITIAL_FINGERS);
  const [now, setNow] = useState(() => Date.now());
  const colorIndex = useRef(0);

  // Relógio da contagem (RF-13.4) e numeração ao fim dos 3 segundos (RF-13.3).
  useEffect(() => {
    if (state.phase !== 'counting') return;
    const interval = setInterval(() => {
      const time = Date.now();
      setNow(time);
      setState((current) => fingersTick(current, time, Math.random));
    }, 50);
    return () => clearInterval(interval);
  }, [state]);

  // RF-13.10: no Safari do iPhone o gesto de pinça ainda pode dar zoom; bloqueia o gesto
  // e o arrastar da página enquanto esta tela está aberta.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const node = area.current as unknown as HTMLElement | null;
    const block = (event: Event) => event.preventDefault();
    document.addEventListener('gesturestart', block);
    node?.addEventListener('touchmove', block, { passive: false });
    return () => {
      document.removeEventListener('gesturestart', block);
      node?.removeEventListener('touchmove', block);
    };
  }, []);

  // RF-13.5: vibra ao numerar.
  useEffect(() => {
    if (state.phase === 'done') Vibration.vibrate(150);
  }, [state.phase]);

  const onTouches = (event: GestureResponderEvent) => {
    // RF-13.7: com o resultado na tela, os toques não mudam nada até "Jogar de novo".
    if (state.phase === 'done') return;
    const touches = Array.from(event.nativeEvent.touches ?? []);
    const time = Date.now();
    setFingers((current) => {
      const next: Record<string, Finger> = {};
      for (const touch of touches) {
        const id = String(touch.identifier);
        next[id] = {
          x: touch.pageX - offset.current.x,
          y: touch.pageY - offset.current.y,
          color: current[id]?.color ?? COLORS[colorIndex.current++ % COLORS.length],
        };
      }
      return next;
    });
    setNow(time);
    setState((current) =>
      fingersChanged(
        current,
        touches.map((t) => String(t.identifier)),
        time,
      ),
    );
  };

  const playAgain = () => {
    setFingers({});
    setState(INITIAL_FINGERS);
  };

  const ids = Object.keys(fingers);
  const progress = holdProgress(state, now);
  const secondsLeft = Math.ceil((HOLD_MS * (1 - progress)) / 1000);
  const message =
    state.phase === 'done'
      ? 'Sorteio feito! Dedos liberados.'
      : state.phase === 'counting'
        ? `Segurem… ${secondsLeft}`
        : ids.length === 1
          ? 'Mais um dedo e já dá para sortear.'
          : 'Cada um apoia um dedo na tela.';

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: 'Dedos na tela' }} />
      {/* RF-13.9: área fixa das mensagens, com a mesma altura em todas as fases, para a
          área dos dedos nunca mudar de lugar nem ficar atrás do botão. */}
      <View style={styles.header} testID="fingers-header">
        <View style={styles.messageBox}>
          <ThemedText
            type="subtitle"
            style={styles.center}
            numberOfLines={2}
            adjustsFontSizeToFit
            accessibilityLiveRegion="polite">
            {message}
          </ThemedText>
        </View>
        <View style={styles.actionBox}>
          {state.phase === 'done' ? (
            <PrimaryButton label="Jogar de novo" icon={ACTION_ICONS.repetir} onPress={playAgain} />
          ) : (
            // RF-13.4: barra da contagem, recomeça se um dedo entra ou sai.
            <View style={[styles.track, { backgroundColor: theme.backgroundElement }]}>
              <View
                testID="fingers-progress"
                style={[styles.bar, { width: `${progress * 100}%`, backgroundColor: theme.accent }]}
              />
            </View>
          )}
        </View>
      </View>
      <View
        style={[
          styles.areaFrame,
          { borderColor: theme.backgroundElement, marginBottom: Spacing.three + insets.bottom },
        ]}>
        <View
          ref={area}
          testID="fingers-area"
          accessibilityLabel="Área para apoiar os dedos"
          style={styles.area}
          onLayout={() =>
            area.current?.measureInWindow((x, y) => {
              offset.current = { x, y };
            })
          }
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onTouchStart={onTouches}
          onTouchMove={onTouches}
          onTouchEnd={onTouches}
          onTouchCancel={onTouches}>
          {ids.map((id) => {
            const finger = fingers[id];
            const number = state.phase === 'done' ? state.numbers[id] : undefined;
            const scale = state.phase === 'counting' ? 1 + 0.25 * progress : 1;
            return (
              <View
                key={id}
                pointerEvents="none"
                accessibilityLabel={number ? `Dedo número ${number}` : 'Dedo'}
                style={[
                  styles.circle,
                  {
                    left: finger.x - CIRCLE / 2,
                    top: finger.y - CIRCLE / 2,
                    borderColor: finger.color,
                    backgroundColor: number ? finger.color : 'transparent',
                    transform: [{ scale }],
                  },
                ]}>
                {number !== undefined && <ThemedText style={styles.number}>{number}</ThemedText>}
              </View>
            );
          })}
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    gap: Spacing.two,
  },
  messageBox: {
    // Sempre duas linhas do subtítulo, mesmo quando a mensagem cabe em uma.
    height: 2 * 44,
    justifyContent: 'center',
  },
  actionBox: {
    // Altura do botão grande; a barra fica centrada nesse espaço.
    height: 64,
    justifyContent: 'center',
  },
  center: {
    textAlign: 'center',
  },
  track: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
  },
  areaFrame: {
    flex: 1,
    marginHorizontal: Spacing.three,
    borderWidth: 2,
    borderRadius: Radius.panel,
    overflow: 'hidden',
  },
  area: {
    flex: 1,
    // RF-13.10: na web, mexer os dedos não dá zoom, não rola a página nem seleciona texto.
    ...(Platform.OS === 'web' &&
      ({
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      } as object)),
  },
  circle: {
    position: 'absolute',
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    color: '#FFFFFF',
    fontSize: 44,
    lineHeight: 52,
    fontWeight: 600,
  },
});
