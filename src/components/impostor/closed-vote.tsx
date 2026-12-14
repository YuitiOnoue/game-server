import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { InlinePlayerName } from '@/components/player-color-mark';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { SegmentedControl } from '@/components/segmented-control';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  aliveOf,
  nextVoter,
  pendingVoters,
  voteOptions,
  type ImpostorGame,
} from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';

type ClosedVoteProps = {
  game: ImpostorGame;
  nameOf: (id: PlayerId) => string;
  colors: PlayerColorMap;
  onVote: (targetId: PlayerId, voterId: PlayerId) => void;
  /** Volta para a rodada; só antes do primeiro voto. */
  onCancel: () => void;
  /** Jogadores com aparelho vinculado na sala online: votam nele (IMP-10.4). */
  remote?: PlayerId[];
  hostId?: PlayerId;
};

/**
 * Votação fechada (IMP-05.2): o celular passa por cada jogador ainda no jogo,
 * que vota em segredo em outro jogador. O voto aberto na tela some ao voltar ou
 * minimizar o app (IMP-09.1), e ao retomar volta para "Passe o celular" (IMP-08.2).
 */
export function ClosedVote({
  game,
  nameOf,
  colors,
  onVote,
  onCancel,
  remote = [],
  hostId,
}: ClosedVoteProps) {
  const bottomInset = useBottomInsetPadding();
  const [openFor, setOpenFor] = useState<PlayerId | null>(null);
  const [choice, setChoice] = useState<PlayerId | null>(null);
  const [allHere, setAllHere] = useState(false);
  useHideSecret(() => {
    setOpenFor(null);
    setChoice(null);
  });
  const done = Object.keys(game.ballots ?? {}).length;
  const total = aliveOf(game).length;
  const voter =
    hostId !== undefined && pendingVoters(game).includes(hostId)
      ? hostId
      : nextVoter(game, allHere ? [] : remote);
  if (voter == null) {
    const pending = pendingVoters(game);
    if (pending.length === 0) return null;
    // IMP-10.4: o host vê quantos votaram, nunca em quem.
    return (
      <RemoteWait
        title="Cada um vota no próprio celular"
        progress={`${done} de ${total} já votaram`}
        waitingFor={pending.map((id) => ({ name: nameOf(id), color: colors[id] }))}
        onUseThisPhone={() => setAllHere(true)}>
        {done === 0 && (
          <PrimaryButton
            icon="arrow-left"
            label="Voltar à rodada"
            variant="secondary"
            onPress={onCancel}
          />
        )}
      </RemoteWait>
    );
  }

  if (openFor !== voter) {
    return (
      <>
        <PassPhone
          own={hostId === voter}
          fallback={allHere && remote.includes(voter)}
          name={nameOf(voter)}
          color={colors[voter]}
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
      <ThemedText type="subtitle">
        <InlinePlayerName name={nameOf(voter)} color={colors[voter]} />, em quem você vota?
      </ThemedText>
      <ThemedText themeColor="textSecondary">Ninguém mais vê o seu voto.</ThemedText>
      <SegmentedControl
        options={voteOptions(game, voter).map((id) => ({
          value: id,
          label: nameOf(id),
          markerColor: colors[id],
        }))}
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
          onVote(choice, voter);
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
