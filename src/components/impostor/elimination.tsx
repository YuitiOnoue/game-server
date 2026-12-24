import { StyleSheet, View } from 'react-native';

import { InlinePlayerName } from '@/components/player-color-mark';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { GuessQuestion } from '@/components/impostor/guess-question';
import { PhaseLayout } from '@/components/impostor/phase-layout';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { asksForAnotherRound, type ImpostorGame, type ImpostorNotice } from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import { useTheme } from '@/hooks/use-theme';

type EliminationProps = {
  game: ImpostorGame;
  notice: ImpostorNotice | null;
  nameOf: (id: PlayerId) => string;
  colors: PlayerColorMap;
  /** Jogadores com aparelho na sala online: o palpite vem dele (IMP-10.8). */
  remote: readonly PlayerId[];
  /** IMP-05.4: resposta do "acertou a palavra?" (só na fase `guess`). */
  onAnswerGuess: (correct: boolean) => void;
  onContinue: () => void;
  /** IMP-01.10: "Encerrar" no "Mais uma rodada?" da duração dinâmica. */
  onEndByGroup: () => void;
};

/**
 * Tela de eliminação (IMP-05.4): quem saiu e se era impostor. Se era impostor e o
 * palpite está ligado, pergunta se ele acertou a palavra.
 */
export function Elimination({
  game,
  notice,
  nameOf,
  colors,
  remote,
  onAnswerGuess,
  onContinue,
  onEndByGroup,
}: EliminationProps) {
  const theme = useTheme();
  const guessingId = game.phase === 'guess' ? game.guessingId : null;
  const guessing = guessingId != null;
  const playerId = notice?.playerId ?? guessingId;
  const wasImpostor = notice?.wasImpostor ?? guessing;

  const title =
    playerId == null
      ? 'Ninguém foi eliminado'
      : notice?.via === 'guess'
        ? `${nameOf(playerId)} errou a palavra e saiu do jogo`
        : `${nameOf(playerId)} saiu do jogo`;

  const header = (
    <>
      <ThemedText type="subtitle" accessibilityRole="header" accessibilityLabel={title}>
        {playerId == null ? (
          title
        ) : (
          <>
            <InlinePlayerName name={nameOf(playerId)} color={colors[playerId]} />
            {notice?.via === 'guess' ? ' errou a palavra e saiu do jogo' : ' saiu do jogo'}
          </>
        )}
      </ThemedText>
      {playerId != null && notice?.via !== 'guess' && (
        <View
          style={[
            styles.card,
            { backgroundColor: wasImpostor ? theme.successSoft : theme.backgroundElement },
          ]}>
          <ThemedText
            type="subtitle"
            style={[styles.center, wasImpostor && { color: theme.onSuccessSoft }]}>
            {wasImpostor ? 'Era impostor!' : 'Não era impostor'}
          </ThemedText>
        </View>
      )}
    </>
  );

  if (guessingId != null) {
    return (
      <GuessQuestion
        game={game}
        playerId={guessingId}
        nameOf={nameOf}
        colors={colors}
        remote={remote.includes(guessingId)}
        onAnswer={onAnswerGuess}
        header={header}
        listPrompt="Antes de sair, o impostor tenta adivinhar a palavra. Qual é a palavra?"
        spokenPrompt="Antes de sair, o impostor tenta adivinhar a palavra em voz alta. O impostor acertou a palavra?"
        canSkip
      />
    );
  }

  if (asksForAnotherRound(game)) {
    // IMP-01.10: o grupo combina em voz alta e quem está com o celular toca.
    return (
      <PhaseLayout
        footer={
          <>
            <PrimaryButton
              icon={ACTION_ICONS.encerrar}
              label="Encerrar"
              variant="danger"
              size="medium"
              onPress={onEndByGroup}
            />
            <PrimaryButton icon="arrow-right-circle" label="Mais uma rodada" onPress={onContinue} />
          </>
        }>
        {header}
        <ThemedText type="subtitle" style={styles.center}>
          Mais uma rodada?
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          Se o grupo encerrar agora, os impostores vencem.
        </ThemedText>
      </PhaseLayout>
    );
  }

  return (
    <PhaseLayout
      footer={
        <PrimaryButton
          icon={game.phase === 'finished' ? ACTION_ICONS.vitoria : 'arrow-right-circle'}
          label={game.phase === 'finished' ? 'Ver resultado' : 'Próxima rodada'}
          onPress={onContinue}
        />
      }>
      {header}
    </PhaseLayout>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: 'center',
  },
  center: {
    textAlign: 'center',
  },
});
