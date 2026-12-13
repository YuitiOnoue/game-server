import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { InlinePlayerName } from '@/components/player-color-mark';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { RemoteWait } from '@/components/impostor/remote-wait';
import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import {
  nextToReveal,
  pendingReveals,
  revealFor,
  seenOf,
  type ImpostorGame,
} from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { useTheme } from '@/hooks/use-theme';

/**
 * Distribuição secreta (IMP-02.2): passe o celular, deslize, veja a palavra ou o
 * papel de impostor e confirme. O segredo nunca fica salvo como "aberto": ao
 * voltar ou minimizar, a tela volta para "Passe o celular" (IMP-08.2, IMP-09.1).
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
  const theme = useTheme();
  const [openFor, setOpenFor] = useState<PlayerId | null>(null);
  const [allHere, setAllHere] = useState(false);
  useHideSecret(() => setOpenFor(null));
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

  if (openFor !== playerId) {
    return (
      <PassPhone
        own={hostId === playerId}
        fallback={allHere && remote.includes(playerId)}
        name={nameOf(playerId)}
        color={colors[playerId]}
        note={`${seen + 1} de ${game.participants.length}`}
        onReveal={() => setOpenFor(playerId)}
      />
    );
  }

  const reveal = revealFor(game, playerId);
  return (
    <View style={styles.reveal}>
      <ThemedText themeColor="textSecondary">
        <InlinePlayerName name={nameOf(playerId)} color={colors[playerId]} />
      </ThemedText>
      {reveal.role === 'innocent' ? (
        <>
          <ThemedText themeColor="textSecondary">A palavra secreta é</ThemedText>
          <ThemedText
            type="title"
            style={styles.secret}
            accessibilityLabel={`Palavra secreta: ${reveal.word}`}>
            {reveal.word}
          </ThemedText>
        </>
      ) : (
        <>
          <ThemedText type="title" style={[styles.secret, { color: theme.danger }]}>
            Você é o impostor
          </ThemedText>
          {reveal.hint ? (
            <View style={[styles.hint, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText themeColor="textSecondary">Dica</ThemedText>
              <ThemedText
                type="subtitle"
                style={styles.textCenter}
                accessibilityLabel={`Dica: ${reveal.hint}`}>
                {reveal.hint}
              </ThemedText>
            </View>
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.textCenter}>
              Sem dica nesta partida. Ouça os outros e disfarce.
            </ThemedText>
          )}
        </>
      )}
      <ThemedText type="small" themeColor="textSecondary" style={styles.textCenter}>
        Memorize: depois de confirmar, não dá para ver de novo.
      </ThemedText>
      <View style={styles.button}>
        <PrimaryButton
          icon={ACTION_ICONS.confirmar}
          label="Confirmar"
          onPress={() => {
            setOpenFor(null);
            onConfirm(playerId);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  textCenter: {
    textAlign: 'center',
  },
  reveal: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  secret: {
    textAlign: 'center',
  },
  hint: {
    alignSelf: 'stretch',
    alignItems: 'center',
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
  button: {
    alignSelf: 'stretch',
    marginTop: Spacing.four,
  },
});
