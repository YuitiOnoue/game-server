import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { CHANGELOG } from '@/constants/changelog';
import { ScreenContent, Spacing } from '@/constants/theme';
import { isNewSince } from '@/domain/changelog';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useTheme } from '@/hooks/use-theme';

/**
 * Novidades de cada versão (RNF-10), do CHANGELOG.md. Abre ao tocar na versão no
 * rodapé da tela inicial e sozinha depois de uma atualização; nesse caso `desde`
 * é a versão vista antes, e as versões mais novas ganham o selo "Novo".
 */
export default function WhatsNewScreen() {
  const { desde } = useLocalSearchParams<{ desde?: string }>();
  const theme = useTheme();
  const bottomInset = useBottomInsetPadding();

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        {CHANGELOG.map((entry) => {
          const isNew = isNewSince(entry.version, desde ?? null);
          return (
            <View
              key={entry.version}
              style={[
                styles.card,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: isNew ? theme.accent : 'transparent',
                },
              ]}>
              <View style={styles.header}>
                <ThemedText type="subtitle" style={styles.version}>
                  {`v${entry.version}`}
                </ThemedText>
                {isNew && (
                  <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                    <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
                      Novo
                    </ThemedText>
                  </View>
                )}
              </View>
              {entry.items.map((item) => (
                <View key={item} style={styles.item}>
                  <ThemedText>•</ThemedText>
                  <ThemedText style={styles.itemText}>{item}</ThemedText>
                </View>
              ))}
            </View>
          );
        })}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    borderWidth: 2,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  version: {
    flex: 1,
  },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: 999,
  },
  item: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  itemText: {
    flex: 1,
  },
});
