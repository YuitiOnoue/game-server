import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useDatabase } from '@/components/database-provider';
import { ListRow } from '@/components/list-row';
import { NotFound } from '@/components/not-found';
import { Notice } from '@/components/notice';
import { ThemedView } from '@/components/themed-view';
import { ScreenContent, Spacing } from '@/constants/theme';
import { listProfiles, mergeProfiles, profilesInSameSession } from '@/db/profiles-repository';
import { formatSessionCount, type Profile } from '@/domain/profiles';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';

/** Escolhe o perfil que se junta ao aberto (RF-18.7). */
export default function MergeProfileScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [profiles] = useState(() => listProfiles(db));
  const [blocked] = useState(() => profilesInSameSession(db, Number(id)));
  const [chosen, setChosen] = useState<Profile | null>(null);
  const profile = profiles.find((p) => p.id === Number(id));

  if (!profile) return <NotFound title="Juntar perfis" message="Perfil não encontrado." />;

  const others = profiles.filter((p) => p.id !== profile.id);
  // Quem pode ser juntado vem primeiro.
  const sorted = [
    ...others.filter((p) => !blocked.has(p.id)),
    ...others.filter((p) => blocked.has(p.id)),
  ];

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
        <Notice
          text={
            others.length === 0
              ? 'Não há outro perfil para juntar.'
              : `Escolha o outro perfil da mesma pessoa. O nome "${profile.name}" fica.`
          }
        />
        {sorted.map((other) => (
          <ListRow
            key={other.id}
            title={other.name}
            detail={
              blocked.has(other.id)
                ? `Já esteve na mesma sessão que "${profile.name}"`
                : formatSessionCount(other.sessionCount)
            }
            disabled={blocked.has(other.id)}
            onPress={() => setChosen(other)}
          />
        ))}
      </ScrollView>
      <ConfirmDialog
        visible={chosen !== null}
        title="Juntar perfis?"
        message={`“${profile.name}” recebe as sessões e partidas de “${chosen?.name}”. “${chosen?.name}” sai da lista. Não dá para desfazer.`}
        confirmLabel="Juntar"
        tone="danger"
        onConfirm={() => {
          if (chosen) mergeProfiles(db, profile.id, chosen.id);
          setChosen(null);
          router.back();
        }}
        onCancel={() => setChosen(null)}
      />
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
