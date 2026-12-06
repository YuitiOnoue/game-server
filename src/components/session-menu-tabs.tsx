import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SessionMenuTab = 'jogar' | 'ferramentas' | 'sessao';

const TABS: { key: SessionMenuTab; label: string }[] = [
  { key: 'jogar', label: 'Jogar' },
  { key: 'ferramentas', label: 'Ferramentas' },
  { key: 'sessao', label: 'Sessão' },
];

type Props = {
  value: SessionMenuTab;
  onChange: (tab: SessionMenuTab) => void;
};

/**
 * Abas embaixo do menu da sessão (RF-01.13). Toda aba tem cor (RNF-06):
 * a escolhida em azul cheio, as outras em azul claro.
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
          paddingBottom: Spacing.two + insets.bottom,
        },
      ]}>
      {TABS.map((tab) => {
        const selected = tab.key === value;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            aria-selected={selected}
            onPress={() => onChange(tab.key)}
            style={(state) => [
              styles.tab,
              { backgroundColor: selected ? theme.accent : theme.accentSoft },
              state.pressed && styles.pressed,
            ]}>
            <ThemedText
              type="smallBold"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.label, { color: selected ? theme.onAccent : theme.onAccentSoft }]}>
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
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    minHeight: 56,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.half,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
  label: {
    fontSize: 17,
    lineHeight: 22,
  },
});
