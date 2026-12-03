import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDatabase } from '@/components/database-provider';
import { PrimaryButton } from '@/components/primary-button';
import { TeamList } from '@/components/team-list';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useLastDraw } from '@/db/use-last-draw';
import { useTheme } from '@/hooks/use-theme';

/**
 * Resultado do sorteio. Só oferece "Voltar ao menu": para sortear de novo,
 * o usuário entra outra vez em "Sortear times" pelo menu (§7.1).
 */
export default function DrawResultScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const lastDraw = useLastDraw(db, sessionId);

  const backToMenu = () =>
    router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } });

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {lastDraw ? (
          <TeamList teams={lastDraw.teams} />
        ) : (
          <ThemedText themeColor="textSecondary">Nenhum sorteio encontrado.</ThemedText>
        )}
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
        <PrimaryButton label="Voltar ao menu" onPress={backToMenu} />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
  },
  footer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
