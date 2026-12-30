import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ButtonIconName } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SessionMenuTab = 'jogar' | 'ferramentas' | 'sessao';

const TABS: { key: SessionMenuTab; label: string; icon: ButtonIconName }[] = [
  { key: 'jogar', label: 'Jogar', icon: 'gamepad-variant' },
  { key: 'ferramentas', label: 'Ferramentas', icon: 'toolbox-outline' },
  { key: 'sessao', label: 'Sessão', icon: 'account-group' },
];

type Props = {
  value: SessionMenuTab;
  onChange: (tab: SessionMenuTab) => void;
};

/**
 * Abas embaixo do menu da sessão (RF-01.13): ícone desenhado e nome; a escolhida fica
 * em azul, com o ícone numa pastilha azul clara.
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
          backgroundColor: theme.backgroundElement,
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
            style={(state) => [styles.tab, state.pressed && styles.pressed]}>
            <View style={[styles.icon, selected && { backgroundColor: theme.accentSoft }]}>
              <MaterialCommunityIcons
                name={tab.icon}
                size={28}
                color={selected ? theme.onAccentSoft : theme.textSecondary}
                aria-hidden
                importantForAccessibility="no-hide-descendants"
              />
            </View>
            <ThemedText
              type={selected ? 'smallBold' : 'small'}
              numberOfLines={1}
              style={[
                styles.label,
                { color: selected ? theme.onAccentSoft : theme.textSecondary },
              ]}>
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
    borderTopLeftRadius: Radius.card,
    borderTopRightRadius: Radius.card,
  },
  tab: {
    flex: 1,
    minHeight: 64,
    paddingTop: Spacing.two,
    paddingHorizontal: Spacing.half,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
  },
  icon: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.half,
    borderRadius: Radius.pill,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    fontSize: 16,
    lineHeight: 20,
  },
});
