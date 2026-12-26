import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { FooterRow, PhaseLayout } from '@/components/impostor/phase-layout';
import { InlinePlayerName } from '@/components/player-color-mark';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { isCorrectGuess, type ImpostorGame } from '@/domain/impostor';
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
  /** O que aparece acima da pergunta: quem é o impostor. */
  header: ReactNode;
  /** Pergunta neste celular, para o palpite falado ou escolhido na lista (IMP-01.12). */
  spokenPrompt: string;
  listPrompt: string;
  /** Com a lista, o impostor pode não tentar; conta como erro (IMP-05.4). */
  canSkip?: boolean;
  /** Linha pequena depois da pergunta. */
  note?: ReactNode;
};

/**
 * "Acertou a palavra?" no host (IMP-04.5, IMP-05.4), com as respostas no rodapé. Com o impostor
 * conectado, espera o palpite do aparelho dele; se o que ele digitou não bateu, o grupo decide
 * (IMP-10.8).
 */
export function GuessQuestion({
  game,
  playerId,
  nameOf,
  colors,
  remote,
  onAnswer,
  header,
  spokenPrompt,
  listPrompt,
  canSkip,
  note,
}: GuessQuestionProps) {
  const [here, setHere] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const name = <InlinePlayerName name={nameOf(playerId)} color={colors[playerId]} />;
  const text = game.pendingGuess?.text;
  if (text) {
    return (
      <PhaseLayout footer={<GuessAnswer onAnswer={onAnswer} />}>
        {header}
        <ThemedText
          type="subtitle"
          accessibilityLabel={`${nameOf(playerId)} chutou “${text}”. Acertou?`}>
          {name} chutou “{text}”. Acertou?
        </ThemedText>
        {note}
      </PhaseLayout>
    );
  }
  if (remote && !here) {
    return (
      <PhaseLayout
        footer={
          <PrimaryButton
            icon={ACTION_ICONS.mostrarNesteCelular}
            label="Responder neste celular"
            variant="secondary"
            onPress={() => setHere(true)}
          />
        }>
        {header}
        <ActivityIndicator size="large" />
        <ThemedText
          type="subtitle"
          accessibilityLabel={`Esperando o palpite de ${nameOf(playerId)}`}>
          Esperando o palpite de {name}
        </ThemedText>
        {note}
      </PhaseLayout>
    );
  }
  if (game.wordList) {
    // IMP-01.12: o palpite é escolhido na lista e o app confere.
    return (
      <PhaseLayout
        footer={
          <>
            {canSkip && (
              <PrimaryButton
                icon={ACTION_ICONS.cancelar}
                label="Não vai tentar"
                variant="secondary"
                size="medium"
                onPress={() => onAnswer(false)}
              />
            )}
            <PrimaryButton
              icon={ACTION_ICONS.confirmar}
              label="Confirmar palpite"
              disabled={choice == null}
              onPress={() => choice != null && onAnswer(isCorrectGuess(game, choice))}
            />
          </>
        }>
        {header}
        <ThemedText themeColor="textSecondary">{listPrompt}</ThemedText>
        <SegmentedControl
          options={game.wordList.words.map((w) => ({ value: w, label: w }))}
          value={choice ?? undefined}
          onChange={setChoice}
          accessibilityLabel="Palpite"
          wrap
        />
        {note}
      </PhaseLayout>
    );
  }
  return (
    <PhaseLayout footer={<GuessAnswer onAnswer={onAnswer} />}>
      {header}
      <ThemedText themeColor="textSecondary">{spokenPrompt}</ThemedText>
      {note}
    </PhaseLayout>
  );
}

function GuessAnswer({ onAnswer }: { onAnswer: (correct: boolean) => void }) {
  return (
    <FooterRow>
      <PrimaryButton
        icon="check-circle-outline"
        label="Acertou"
        size="medium"
        style={styles.answer}
        onPress={() => onAnswer(true)}
      />
      <PrimaryButton
        icon="close-circle-outline"
        label="Errou"
        // Vermelho: errar a palavra tira o impostor da partida (guia de interface, "Botões").
        variant="danger"
        size="medium"
        style={styles.answer}
        onPress={() => onAnswer(false)}
      />
    </FooterRow>
  );
}

/** IMP-04.5: um impostor ainda no jogo se revelou durante a rodada e arrisca a palavra. */
export function RoundGuess(
  props: Pick<
    GuessQuestionProps,
    'game' | 'playerId' | 'nameOf' | 'colors' | 'remote' | 'onAnswer'
  >,
) {
  const { playerId, nameOf, colors } = props;
  const name = <InlinePlayerName name={nameOf(playerId)} color={colors[playerId]} />;
  return (
    <GuessQuestion
      {...props}
      header={<ThemedText type="subtitle">{name} é impostor</ThemedText>}
      listPrompt="Qual é a palavra? Escolha na lista."
      spokenPrompt="Peça o palpite em voz alta. O impostor acertou a palavra?"
      note={
        <ThemedText type="small" themeColor="textSecondary">
          Se errar, {name} sai do jogo.
        </ThemedText>
      }
    />
  );
}

const styles = StyleSheet.create({
  answer: {
    flex: 1,
  },
});
