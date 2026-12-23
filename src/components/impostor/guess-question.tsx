import { useState, type ReactNode } from 'react';
import { ActivityIndicator } from 'react-native';

import { GuessFromList } from '@/components/impostor/word-list';
import { InlinePlayerName } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import type { ImpostorGame } from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import type { PlayerColorMap } from '@/hooks/use-player-colors';

type GuessQuestionProps = {
  game: ImpostorGame;
  playerId: PlayerId;
  nameOf: (id: PlayerId) => string;
  colors: PlayerColorMap;
  /** O impostor tem aparelho na sala online e dá o palpite nele (IMP-10.8). */
  remote: boolean;
  onAnswer: (correct: boolean) => void;
  /** Pergunta neste celular, para o palpite falado ou escolhido na lista. */
  children: ReactNode;
};

/**
 * "Acertou a palavra?" no host (IMP-04.5, IMP-05.4). Com o impostor conectado, espera o palpite
 * do aparelho dele; se o que ele digitou não bateu, o grupo decide (IMP-10.8).
 */
export function GuessQuestion({
  game,
  playerId,
  nameOf,
  colors,
  remote,
  onAnswer,
  children,
}: GuessQuestionProps) {
  const [here, setHere] = useState(false);
  const name = <InlinePlayerName name={nameOf(playerId)} color={colors[playerId]} />;
  const text = game.pendingGuess?.text;
  if (text) {
    return (
      <>
        <ThemedText
          type="subtitle"
          accessibilityLabel={`${nameOf(playerId)} chutou “${text}”. Acertou?`}>
          {name} chutou “{text}”. Acertou?
        </ThemedText>
        <GuessAnswer onAnswer={onAnswer} />
      </>
    );
  }
  if (remote && !here) {
    return (
      <>
        <ActivityIndicator size="large" />
        <ThemedText
          type="subtitle"
          accessibilityLabel={`Esperando o palpite de ${nameOf(playerId)}`}>
          Esperando o palpite de {name}
        </ThemedText>
        <PrimaryButton
          icon={ACTION_ICONS.mostrarNesteCelular}
          label="Responder neste celular"
          variant="secondary"
          onPress={() => setHere(true)}
        />
      </>
    );
  }
  return children;
}

export function GuessAnswer({ onAnswer }: { onAnswer: (correct: boolean) => void }) {
  return (
    <>
      <PrimaryButton icon="check-circle-outline" label="Acertou" onPress={() => onAnswer(true)} />
      <PrimaryButton
        icon="close-circle-outline"
        label="Errou"
        variant="secondary"
        onPress={() => onAnswer(false)}
      />
    </>
  );
}

/** IMP-04.5: um impostor ainda no jogo se revelou durante a rodada e arrisca a palavra. */
export function RoundGuess(props: Omit<GuessQuestionProps, 'children'>) {
  const { game, playerId, nameOf, colors, onAnswer } = props;
  const name = <InlinePlayerName name={nameOf(playerId)} color={colors[playerId]} />;
  return (
    <>
      <ThemedText type="subtitle">{name} é impostor</ThemedText>
      <GuessQuestion {...props}>
        {game.wordList ? (
          <>
            {/* IMP-01.12: o palpite é escolhido na lista e o app confere. */}
            <ThemedText themeColor="textSecondary">Qual é a palavra? Escolha na lista.</ThemedText>
            <GuessFromList game={game} onAnswer={onAnswer} />
          </>
        ) : (
          <>
            <ThemedText themeColor="textSecondary">
              Peça o palpite em voz alta. O impostor acertou a palavra?
            </ThemedText>
            <GuessAnswer onAnswer={onAnswer} />
          </>
        )}
      </GuessQuestion>
      <ThemedText type="small" themeColor="textSecondary">
        Se errar, {name} sai do jogo.
      </ThemedText>
    </>
  );
}
