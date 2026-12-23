import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { KeepAwake } from '@/components/keep-awake';
import { NotFound } from '@/components/not-found';
import { PhrasePearls } from '@/components/online/phrase-pearls';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { phraseResultQuery } from '@/db/phrase-game-repository';
import { phraseResults } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { pearlsView } from '@/domain/online/adivinhe-a-frase';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { usePhrasePearlsOnline } from '@/hooks/use-phrase-pearls-online';
import { usePlayerColorSlots } from '@/hooks/use-player-colors';

/**
 * Pérolas da partida (FRA-05). Com `sala=1`, a partida acabou de ser encerrada e os
 * convidados veem a mesma tela; sem ele, é a consulta pelo histórico (RF-09.5).
 */
export default function PhrasePearlsScreen() {
  const bottomInset = useBottomInsetPadding();
  const db = useDatabase();
  const params = useLocalSearchParams<{ id: string; resultado: string; sala?: string }>();
  const sessionId = Number(params.id);
  const resultId = Number(params.resultado);
  const justEnded = params.sala === '1';
  const slots = usePlayerColorSlots(sessionId);
  const result = useDbQuery(
    () => phraseResultQuery(db, sessionId, resultId).get(),
    [phraseResults],
    `${sessionId}:${resultId}`,
  );
  const view = result ? pearlsView(result.pearls, slots) : null;
  usePhrasePearlsOnline(sessionId, justEnded ? view : null);
  if (!view) return <NotFound message="Esta partida não está mais no histórico." />;

  return (
    <ThemedView style={styles.container}>
      {justEnded && <KeepAwake />}
      <ScrollView contentContainerStyle={[styles.content, !justEnded && bottomInset]}>
        <PhrasePearls view={view} />
      </ScrollView>
      {justEnded && (
        <ScreenFooter>
          <PrimaryButton
            label="Voltar ao menu"
            icon={ACTION_ICONS.voltarAoMenu}
            onPress={() =>
              router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } })
            }
          />
        </ScreenFooter>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { ...ScreenContent, gap: Spacing.three },
});
