import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import { aliveOf, nextVoter, voteOptions, type ImpostorGame } from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';

type ClosedVoteProps = {
  game: ImpostorGame;
  nameOf: (id: PlayerId) => string;
  onVote: (targetId: PlayerId) => void;
  /** Volta para a rodada; só antes do primeiro voto. */
  onCancel: () => void;
};

/**
 * Votação fechada (IMP-05.2): o celular passa por cada jogador ainda no jogo,
 * que vota em segredo em outro jogador. O voto aberto na tela some ao voltar ou
 * minimizar o app (IMP-09.1), e ao retomar volta para "Passe o celular" (IMP-08.2).
 */
export function ClosedVote({ game, nameOf, onVote, onCancel }: ClosedVoteProps) {
  const bottomInset = useBottomInsetPadding();
  const [openFor, setOpenFor] = useState<PlayerId | null>(null);
  const [choice, setChoice] = useState<PlayerId | null>(null);
  useHideSecret(() => {
    setOpenFor(null);
    setChoice(null);
  });
  const voter = nextVoter(game);
  if (voter == null) return null;
  const done = Object.keys(game.ballots ?? {}).length;
  const total = aliveOf(game).length;

  if (openFor !== voter) {
    return (
      <>
        <PassPhone
          name={nameOf(voter)}
          note={`Votação secreta: voto ${done + 1} de ${total}`}
          onReveal={() => {
            setChoice(null);
            setOpenFor(voter);
          }}
        />
        {done === 0 && (
          <ScrollView style={styles.footer} contentContainerStyle={[styles.content, bottomInset]}>
            <PrimaryButton
              icon="arrow-left"
              label="Voltar à rodada"
              variant="secondary"
              onPress={onCancel}
            />
          </ScrollView>
        )}
      </>
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.content, bottomInset]}>
      <ThemedText type="subtitle">{nameOf(voter)}, em quem você vota?</ThemedText>
      <ThemedText themeColor="textSecondary">Ninguém mais vê o seu voto.</ThemedText>
      <SegmentedControl
        options={voteOptions(game, voter).map((id) => ({ value: id, label: nameOf(id) }))}
        value={choice ?? undefined}
        onChange={setChoice}
        accessibilityLabel="Votar em"
        wrap
      />
      <PrimaryButton
        icon={ACTION_ICONS.confirmar}
        label="Confirmar voto"
        disabled={choice == null}
        onPress={() => {
          if (choice == null) return;
          setOpenFor(null);
          setChoice(null);
          onVote(choice);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexGrow: 0,
  },
  content: {
    ...ScreenContent,
    gap: Spacing.three,
  },
});
