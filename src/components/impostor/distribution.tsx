import { useState, type ComponentProps } from 'react';
import { StyleSheet } from 'react-native';

import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { SecretRoleCard, SecretRoleConfirm } from '@/components/impostor/secret-role';
import { PassPhoneName } from '@/components/pass-phone';
import { SecretScreen } from '@/components/secret-screen';
import { SwipeToReveal } from '@/components/swipe-to-reveal';
import { ThemedText } from '@/components/themed-text';
import {
  nextToReveal,
  pendingReveals,
  revealFor,
  seenOf,
  type ImpostorGame,
} from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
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
    <PlayerRole
      key={playerId}
      player={{
        own: hostId === playerId,
        fallback: allHere && remote.includes(playerId),
        name: nameOf(playerId),
        color: colors[playerId],
        note: `${seen + 1} de ${game.participants.length}`,
      }}
      word={reveal.role === 'innocent' ? reveal.word : null}
      hint={reveal.role === 'innocent' ? null : reveal.hint}
      swipeLabel={last ? 'Deslize para começar' : 'Deslize para passar'}
      onConfirm={() => onConfirm(playerId)}
    />
  );
}

/** IMP-02.2: o cartão só recebe um novo toque depois que quem recebeu confirma a entrega. */
function PlayerRole({
  player,
  word,
  hint,
  swipeLabel,
  onConfirm,
}: {
  player: ComponentProps<typeof PassPhoneName>;
  word: string | null;
  hint: string | null;
  swipeLabel: string;
  onConfirm: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [seen, setSeen] = useState(false);
  useHideSecret(() => {
    setConfirmed(false);
    setSeen(false);
  });

  if (!player.own && !confirmed) {
    return (
      <SecretScreen
        who={(compact) => <PassPhoneName {...player} compact={compact} />}
        confirming
        footer={
          <SwipeToReveal
            key="handoff"
            label="Deslize para confirmar"
            actionLabel={`Sou ${player.name}`}
            hint="Arraste até o fim para confirmar que recebeu o celular"
            onReveal={() => setConfirmed(true)}
          />
        }>
        <ThemedText type="subtitle" style={styles.center}>
          Sou {player.name}
        </ThemedText>
      </SecretScreen>
    );
  }
  return (
    <SecretScreen
      who={(compact) => <PassPhoneName {...player} viewing compact={compact} />}
      footer={
        <SecretRoleConfirm key="role" seen={seen} swipeLabel={swipeLabel} onConfirm={onConfirm} />
      }>
      <SecretRoleCard word={word} hint={hint} onSeen={() => setSeen(true)} />
    </SecretScreen>
  );
}

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
});
