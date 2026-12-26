import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useDatabase } from '@/components/database-provider';
import { Notice } from '@/components/notice';
import { SalaAviso } from '@/components/online/sala-aviso';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { TeamList } from '@/components/team-list';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { useLastDraw } from '@/db/use-last-draw';
import { telaTimes } from '@/domain/online/ferramentas';
import { rankedSummary } from '@/domain/ranking';
import { useFerramentaOnline, useSalaFerramenta } from '@/hooks/use-ferramenta-online';
import { usePlayerColors } from '@/hooks/use-player-colors';

/**
 * Resultado do sorteio. Só oferece "Voltar ao menu": para sortear de novo,
 * o usuário entra outra vez em "Sortear times" pelo menu (docs/requisitos/geral.md §8). Quando o sorteio
 * veio do atalho da Partida offline (RF-03.7) ou do contador por time (RF-12.10),
 * volta para a tela de onde saiu.
 */
export default function DrawResultScreen() {
  const db = useDatabase();
  const { id, voltar } = useLocalSearchParams<{ id: string; voltar?: string }>();
  const backLabel =
    voltar === 'partida'
      ? 'Voltar para Partida offline'
      : voltar === 'contador'
        ? 'Voltar para o contador'
        : voltar === 'timer' // Timer por time (RF-04.16).
          ? 'Voltar para o Timer'
          : voltar === 'proibida' // Palavra proibida (PRO-01.1).
            ? 'Voltar para Palavra proibida'
            : voltar === 'mimica' // Mímica (MIM-01.1).
              ? 'Voltar para Mímica'
              : null;
  const sessionId = Number(id);
  const lastDraw = useLastDraw(db, sessionId);
  const playerColors = usePlayerColors(sessionId);

  const summary = lastDraw?.ranked
    ? rankedSummary(lastDraw.ranked.game, lastDraw.ranked.teamStrengths)
    : null;

  // RF-02.11: cada convidado vê em que time está.
  const { sala, jogadores } = useSalaFerramenta(sessionId);
  useFerramentaOnline(
    sessionId,
    sala,
    jogadores,
    lastDraw && ((jogador) => telaTimes(lastDraw.teams, summary, jogador, jogadores)),
  );

  const backToMenu = () =>
    router.dismissTo({ pathname: '/sessao/[id]', params: { id: String(sessionId) } });

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {lastDraw ? (
          <>
            <SalaAviso sala={sala} />
            {/* Sorteio ranqueado (RF-02.3.4): força média de cada time e a diferença. */}
            {summary && <Notice text={summary} />}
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
