import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { HeaderIconButton } from '@/components/header-icon-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';

export const IN_APP_NOTICE_DURATION = 4000;

/** Aviso interno não modal. A ação permanente continua disponível após dispensar. */
export function InAppNotice({
  title,
  message,
  onDismiss,
}: {
  title: string;
  message: string;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, IN_APP_NOTICE_DURATION);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <Card>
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
    </Card>
  );
}

const styles = StyleSheet.create({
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
