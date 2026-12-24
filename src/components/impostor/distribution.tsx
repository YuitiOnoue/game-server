import { useState, type ComponentProps, type ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { SecretRole } from '@/components/impostor/secret-role';
import { PassPhoneName } from '@/components/pass-phone';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import { ScreenContent, Spacing } from '@/constants/theme';
import {
  nextToReveal,
  pendingReveals,
  revealFor,
  seenOf,
  type ImpostorGame,
} from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import { useBottomInsetPadding } from '@/hooks/use-bottom-inset';
import { useHideSecret } from '@/hooks/use-hide-secret';

/**
 * Distribuição secreta (IMP-02.2): confirme a entrega, segure para ver o papel e deslize para
 * passar. Soltar, voltar ou minimizar esconde o segredo (IMP-08.2, IMP-09.1).
 * Com a sala online, quem tem aparelho conectado vê o papel nele (IMP-10.1): o host só espera.
 */
export function Distribution({
  game,
  nameOf,
  colors,
  onConfirm,
  remote = [],
  hostId,
}: {
  game: ImpostorGame;
  nameOf: (id: PlayerId) => string;
  colors: PlayerColorMap;
  onConfirm: (playerId: PlayerId) => void;
  /** Jogadores com aparelho vinculado na sala online (IMP-10.1). */
  remote?: PlayerId[];
  hostId?: PlayerId;
}) {
  const bottomInset = useBottomInsetPadding();
  const [allHere, setAllHere] = useState(false);
  const seen = seenOf(game).length;
  const playerId =
    hostId !== undefined && pendingReveals(game).includes(hostId)
      ? hostId
      : nextToReveal(game, allHere ? [] : remote);
  if (playerId == null) {
    const pending = pendingReveals(game);
    if (pending.length === 0) return null;
    return (
      <RemoteWait
        title="Cada um vê o papel no próprio celular"
        progress={`${seen} de ${game.participants.length} já viram`}
        waitingFor={pending.map((id) => ({ name: nameOf(id), color: colors[id] }))}
        onUseThisPhone={() => setAllHere(true)}
      />
    );
  }

  const reveal = revealFor(game, playerId);
  const last = pendingReveals(game).length === 1;
  return (
    <ScrollView contentContainerStyle={[styles.reveal, bottomInset]}>
      <PlayerHandoff
        key={playerId}
        own={hostId === playerId}
        fallback={allHere && remote.includes(playerId)}
        name={nameOf(playerId)}
        color={colors[playerId]}
        note={`${seen + 1} de ${game.participants.length}`}>
        <SecretRole
          word={reveal.role === 'innocent' ? reveal.word : null}
          hint={reveal.role === 'innocent' ? null : reveal.hint}
          swipeLabel={last ? 'Deslize para começar' : 'Deslize para passar'}
          onConfirm={() => onConfirm(playerId)}
        />
      </PlayerHandoff>
    </ScrollView>
  );
}

/** IMP-02.2: o cartão só recebe um novo toque depois que quem recebeu confirma a entrega. */
function PlayerHandoff({
  children,
  ...player
}: ComponentProps<typeof PassPhoneName> & { children: ReactNode }) {
  const [confirmed, setConfirmed] = useState(false);
  useHideSecret(() => setConfirmed(false));

  return (
    <>
      <PassPhoneName {...player} />
      {player.own || confirmed ? (
        children
      ) : (
        <>
          <ThemedText type="subtitle" style={styles.center}>
            Sou {player.name}
          </ThemedText>
          <SwipeToReveal
            label="Deslize para confirmar"
            actionLabel={`Sou ${player.name}`}
            hint="Arraste até o fim para confirmar que recebeu o celular"
            onReveal={() => setConfirmed(true)}
          />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  reveal: {
    ...ScreenContent,
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  center: {
    textAlign: 'center',
  },
});
