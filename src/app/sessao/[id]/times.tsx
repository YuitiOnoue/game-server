import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { TeamList } from '@/components/team-list';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import { useDbQuery } from '@/db/use-db-query';
import { useLastDraw } from '@/db/use-last-draw';
import { teamName } from '@/domain/teams';
import { usePlayerColors } from '@/hooks/use-player-colors';

/**
 * Resultado do sorteio. Só oferece "Voltar ao menu": para sortear de novo,
 * o usuário entra outra vez em "Sortear times" pelo menu (§7.1). Quando o sorteio
 * veio do atalho de "Nova partida" (RF-03.7) ou do contador por time (RF-12.10),
 * volta para a tela de onde saiu.
 */
export default function DrawResultScreen() {
  const db = useDatabase();
  const { id, voltar } = useLocalSearchParams<{ id: string; voltar?: string }>();
  const backLabel =
    voltar === 'partida'
      ? 'Voltar para Nova partida'
      : voltar === 'contador'
        ? 'Voltar para o contador'
        : null;
  const sessionId = Number(id);
  const lastDraw = useLastDraw(db, sessionId);
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const playerColors = usePlayerColors(sessionId);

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
            <TeamList teams={lastDraw.teams} playerColors={playerColors} />
          </>
        ) : (
          <ThemedText themeColor="textSecondary">Nenhum sorteio encontrado.</ThemedText>
        )}
      </ScrollView>
      <ScreenFooter>
        {backLabel ? (
          <PrimaryButton icon="arrow-left" label={backLabel} onPress={() => router.back()} />
        ) : (
          <PrimaryButton
            icon={ACTION_ICONS.voltarAoMenu}
            label="Voltar ao menu"
            onPress={backToMenu}
          />
        )}
      </ScreenFooter>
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
});
