import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SessionMenuTab = 'jogar' | 'ferramentas' | 'sessao';

const TABS: { key: SessionMenuTab; label: string; icon: string }[] = [
  { key: 'jogar', label: 'Jogar', icon: '🎲' },
  { key: 'ferramentas', label: 'Ferramentas', icon: '🧰' },
  { key: 'sessao', label: 'Sessão', icon: '👥' },
];

type Props = {
  value: SessionMenuTab;
  onChange: (tab: SessionMenuTab) => void;
};

/**
 * Abas embaixo do menu da sessão (RF-01.13): ícone e nome; a escolhida fica
 * em azul, com um traço azul em cima.
 */
export function SessionMenuTabs({ value, onChange }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: theme.background,
          borderTopColor: theme.border,
          paddingBottom: Spacing.one + insets.bottom,
        },
      ]}>
      {TABS.map((tab) => {
        const selected = tab.key === value;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            aria-selected={selected}
            accessibilityLabel={tab.label}
            onPress={() => onChange(tab.key)}
            style={(state) => [
              styles.tab,
              { borderTopColor: selected ? theme.accent : 'transparent' },
              state.pressed && styles.pressed,
            ]}>
            <ThemedText style={styles.icon}>{tab.icon}</ThemedText>
            <ThemedText
              type={selected ? 'smallBold' : 'small'}
              numberOfLines={1}
              style={[styles.label, { color: selected ? theme.accent : theme.textSecondary }]}>
              {tab.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    minHeight: 64,
    borderTopWidth: 3,
    paddingTop: Spacing.two,
    paddingHorizontal: Spacing.half,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.6,
  },
  icon: {
    fontSize: 22,
    lineHeight: 28,
  },
  label: {
    fontSize: 16,
    lineHeight: 20,
  },
});
