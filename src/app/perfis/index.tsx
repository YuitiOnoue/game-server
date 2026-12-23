import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { ListRow } from '@/components/list-row';
import { Notice } from '@/components/notice';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { listProfiles } from '@/db/profiles-repository';
import { loadProfileStats, STATS_TABLES } from '@/db/player-stats-repository';
import { playerProfiles, profiles as profilesTable } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { formatStats } from '@/domain/player-stats';
import { formatSessionCount } from '@/domain/profiles';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';

/** Perfis de jogador (RF-18.4), que valem para todas as sessões. */
export default function ProfilesScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const profiles = useDbQuery(() => listProfiles(db), [profilesTable, playerProfiles]);
  // Partidas e vitórias de cada um (RF-18.6).
  const stats = useDbQuery(() => loadProfileStats(db), STATS_TABLES);

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        <Notice
          text={
            profiles.length === 0
              ? 'Nenhum perfil salvo. Adicione um jogador numa sessão para criar o dele.'
              : 'Cada jogador ganha um perfil quando entra numa sessão. O mesmo nome usa o mesmo perfil.'
          }
        />
        {profiles.map((profile) => (
          <ListRow
            key={profile.id}
            title={profile.name}
            detail={[
              formatSessionCount(profile.sessionCount),
              ...(stats.has(profile.id) ? [formatStats(stats.get(profile.id)!)] : []),
            ].join(' · ')}
            onPress={() =>
              router.push({ pathname: '/perfis/[id]', params: { id: String(profile.id) } })
            }
          />
        ))}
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
});
