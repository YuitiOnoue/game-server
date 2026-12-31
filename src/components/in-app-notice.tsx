import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { HeaderIconButton } from '@/components/header-icon-button';
import { PrimaryButton, type ButtonIconName } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export const IN_APP_NOTICE_DURATION = 4000;
const ANIMATION_DURATION = 150;

/** Notificação interna reutilizável, sobreposta ao topo e sem bloquear o restante da tela. */
export function InAppNotice({
  title,
  message,
  action,
  top = Spacing.two,
  onDismiss,
}: {
  title: string;
  message: string;
  action?: { label: string; icon: ButtonIconName; onPress: () => void };
  top?: number;
  onDismiss: () => void;
}) {
  const theme = useTheme();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const reduced =
      Platform.OS === 'web' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) progress.setValue(1);
    else {
      Animated.timing(progress, {
        toValue: 1,
        duration: ANIMATION_DURATION,
        useNativeDriver: false,
        isInteraction: false,
      }).start();
    }
    const exit = reduced
      ? null
      : setTimeout(() => {
          Animated.timing(progress, {
            toValue: 0,
            duration: ANIMATION_DURATION,
            useNativeDriver: false,
            isInteraction: false,
          }).start();
        }, IN_APP_NOTICE_DURATION - ANIMATION_DURATION);
    const timer = setTimeout(onDismiss, IN_APP_NOTICE_DURATION);
    return () => {
      if (exit !== null) clearTimeout(exit);
      clearTimeout(timer);
      progress.stopAnimation();
    };
  }, [onDismiss, progress]);

  return (
    <Animated.View
      pointerEvents="box-none"
      testID="in-app-notice"
      style={[
        styles.overlay,
        {
          top,
          opacity: progress,
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) },
          ],
        },
      ]}>
      <Card style={[styles.card, { borderColor: theme.border }]}>
        <View style={styles.row}>
          <View style={styles.text} accessibilityLiveRegion="polite">
            <ThemedText type="subtitle">{title}</ThemedText>
            <ThemedText>{message}</ThemedText>
          </View>
          <HeaderIconButton
            icon={ACTION_ICONS.cancelar}
            accessibilityLabel="Dispensar notificação"
            onPress={onDismiss}
          />
        </View>
        {action && (
          <PrimaryButton
            size="medium"
            label={action.label}
            accessibilityLabel={`${action.label} pelo aviso`}
            icon={action.icon}
            onPress={() => {
              onDismiss();
              action.onPress();
            }}
          />
        )}
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    zIndex: 10,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: MaxContentWidth,
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
});
