import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { TeamList } from '@/components/team-list';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useLastDraw } from '@/db/use-last-draw';
import { teamName } from '@/domain/teams';
import { useTheme } from '@/hooks/use-theme';

/**
 * Resultado do sorteio. Só oferece "Voltar ao menu": para sortear de novo,
 * o usuário entra outra vez em "Sortear times" pelo menu (§7.1). Quando o sorteio
 * veio do atalho de "Nova partida", volta para ela (RF-03.7).
 */
export default function DrawResultScreen() {
  const theme = useTheme();
  const db = useDatabase();
  const { id, voltar } = useLocalSearchParams<{ id: string; voltar?: string }>();
  const fromMatch = voltar === 'partida';
  const sessionId = Number(id);
  const lastDraw = useLastDraw(db, sessionId);

  const backToMenu = () =>
    router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } });

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {lastDraw ? (
          <>
            {/* Sorteio ranqueado (RF-02.3): força média de cada time. */}
            {lastDraw.ranked && (
              <Notice
                text={`Equilibrado por ${lastDraw.ranked.game}. Força média: ${lastDraw.ranked.teamStrengths
                  .map((value, index) => `${teamName(index)} ${value}`)
                  .join(' · ')}`}
              />
            )}
            <TeamList teams={lastDraw.teams} />
          </>
        ) : (
          <ThemedText themeColor="textSecondary">Nenhum sorteio encontrado.</ThemedText>
        )}
      </ScrollView>
      <SafeAreaView edges={['bottom']} style={[styles.footer, { borderColor: theme.border }]}>
        {fromMatch ? (
          <PrimaryButton label="Voltar para Nova partida" onPress={() => router.back()} />
        ) : (
          <PrimaryButton label="Voltar ao menu" onPress={backToMenu} />
        )}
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
    gap: Spacing.three,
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
