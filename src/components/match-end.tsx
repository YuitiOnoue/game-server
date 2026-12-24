import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Notice } from '@/components/notice';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenFooter } from '@/components/screen-footer';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { MatchReopenConflict } from '@/db/matches-repository';
import { competitorLabel, joinNames, type MatchState } from '@/domain/match';

/**
 * Fim de um jogo próprio que usa a partida da sessão (Stop, Palavra proibida, Meu top 5): quem
 * venceu, a colocação final (RF-05.9) em `children` e as ações do template T5.
 */
export function MatchEnd({
  sessionId,
  pathname,
  state,
  names,
  onUndo,
  children,
}: {
  sessionId: number;
  /** Tela do jogo, aberta de novo em "Jogar de novo" ou na partida em andamento. */
  pathname: '/sessao/[id]/stop' | '/sessao/[id]/palavra-proibida' | '/sessao/[id]/meu-top-5';
  state: MatchState;
  names: Record<number, string>;
  /** Reabre a partida. O `MatchReopenConflict` é tratado aqui. */
  onUndo: () => void;
  children: ReactNode;
}) {
  const [conflito, setConflito] = useState<number | null>(null);
  const winners = (state.result?.winners ?? []).map((key) => competitorLabel(key, names));
  const abrir = (params: { matchId?: string }) =>
    router.replace({ pathname, params: { id: String(sessionId), ...params } });
  const desfazer = () => {
    try {
      onUndo();
    } catch (error) {
      if (!(error instanceof MatchReopenConflict)) throw error;
      setConflito(error.activeMatchId);
    }
  };
  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <Notice
          tone="success"
          text={
            winners.length === 0
              ? 'Sem vencedor'
              : state.result?.draw
                ? `Empate: ${joinNames(winners)}`
                : `${winners[0]} venceu!`
          }
        />
        {children}
      </ScrollView>
      <ScreenFooter>
        <View style={styles.row}>
          <PrimaryButton
            label="Desfazer"
            variant="secondary"
            size="medium"
            icon={ACTION_ICONS.desfazer}
            style={styles.flex}
            disabled={!state.undo}
            onPress={desfazer}
          />
          <PrimaryButton
            label="Voltar ao menu"
            variant="secondary"
            size="medium"
            icon={ACTION_ICONS.voltarAoMenu}
            style={styles.flex}
            onPress={() => router.back()}
          />
        </View>
        <PrimaryButton
          label="Jogar de novo"
          icon={ACTION_ICONS.repetir}
          onPress={() => abrir({})}
        />
      </ScreenFooter>
      <ConfirmDialog
        visible={conflito !== null}
        title="Já há uma partida em andamento"
        message="O resultado desta partida foi mantido. Você pode continuar a partida em andamento."
        confirmLabel="Abrir partida em andamento"
        cancelLabel="Voltar ao resultado"
        onConfirm={() => {
          setConflito(null);
          abrir({ matchId: String(conflito) });
        }}
        onCancel={() => setConflito(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});
