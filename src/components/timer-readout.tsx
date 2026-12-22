import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';

export function TimerReadout({
  text,
  label,
  large = false,
  expired = false,
}: {
  text: string;
  label: string;
  large?: boolean;
  expired?: boolean;
}) {
  return (
    <ThemedText
      type="title"
      style={[styles.time, large && styles.timeLarge]}
      themeColor={expired ? 'danger' : undefined}
      accessibilityLabel={`${label}: ${text}`}
      accessibilityLiveRegion={expired ? 'assertive' : 'none'}>
      {text}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  time: {
    textAlign: 'center',
    fontSize: 64,
    lineHeight: 72,
    fontVariant: ['tabular-nums'],
  },
  timeLarge: {
    fontSize: 96,
    lineHeight: 108,
  },
});
