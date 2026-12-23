import { StyleSheet, View } from 'react-native';

import { InlinePlayerName } from '@/components/player-color-mark';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { GuessAnswer, GuessQuestion } from '@/components/impostor/guess-question';
import { GuessFromList } from '@/components/impostor/word-list';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import {
  asksForAnotherRound,
  canUndo,
  type ImpostorGame,
  type ImpostorNotice,
} from '@/domain/impostor';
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
  /** IMP-06.4 */
  onUndo: () => void;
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
  onUndo,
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

  return (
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
            { backgroundColor: wasImpostor ? theme.danger : theme.backgroundElement },
          ]}>
          <ThemedText
            type="subtitle"
            style={[styles.center, wasImpostor && { color: theme.onAccent }]}>
            {wasImpostor ? 'Era impostor!' : 'Não era impostor'}
          </ThemedText>
        </View>
      )}
      {guessingId != null ? (
        <GuessQuestion
          game={game}
          playerId={guessingId}
          nameOf={nameOf}
          colors={colors}
          remote={remote.includes(guessingId)}
          onAnswer={onAnswerGuess}>
          {game.wordList ? (
            <>
              {/* IMP-01.12: o palpite é escolhido na lista e o app confere. */}
              <ThemedText themeColor="textSecondary">
                Antes de sair, o impostor tenta adivinhar a palavra. Qual é a palavra?
              </ThemedText>
              <GuessFromList game={game} onAnswer={onAnswerGuess} />
              <PrimaryButton
                icon={ACTION_ICONS.cancelar}
                label="Não vai tentar"
                variant="secondary"
                onPress={() => onAnswerGuess(false)}
              />
            </>
          ) : (
            <>
              <ThemedText themeColor="textSecondary">
                Antes de sair, o impostor tenta adivinhar a palavra em voz alta. O impostor acertou
                a palavra?
              </ThemedText>
              <GuessAnswer onAnswer={onAnswerGuess} />
            </>
          )}
        </GuessQuestion>
      ) : asksForAnotherRound(game) ? (
        <>
          {/* IMP-01.10: o grupo combina em voz alta e quem está com o celular toca. */}
          <ThemedText type="subtitle" style={styles.center}>
            Mais uma rodada?
          </ThemedText>
          <ThemedText themeColor="textSecondary">
            Se o grupo encerrar agora, os impostores vencem.
          </ThemedText>
          <PrimaryButton icon="arrow-right-circle" label="Mais uma rodada" onPress={onContinue} />
          <PrimaryButton
            icon={ACTION_ICONS.encerrar}
            label="Encerrar"
            variant="secondary"
            onPress={onEndByGroup}
          />
        </>
      ) : (
        <PrimaryButton
          icon={game.phase === 'finished' ? ACTION_ICONS.vitoria : 'arrow-right-circle'}
          label={game.phase === 'finished' ? 'Ver resultado' : 'Próxima rodada'}
          onPress={onContinue}
        />
      )}
      {canUndo(game) && (
        <PrimaryButton
          icon={ACTION_ICONS.desfazer}
          label={guessing || playerId != null ? 'Desfazer eliminação' : 'Desfazer votação'}
          variant="secondary"
          onPress={onUndo}
        />
      )}
    </>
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
