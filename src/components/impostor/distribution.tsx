import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PassPhone } from '@/components/pass-phone';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { nextToReveal, revealFor, type ImpostorGame } from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import { useHideSecret } from '@/hooks/use-hide-secret';
import { useTheme } from '@/hooks/use-theme';

/**
 * Distribuição secreta (IMP-02.2): passe o celular, deslize, veja a palavra ou o
 * papel de impostor e confirme. O segredo nunca fica salvo como "aberto": ao
 * voltar ou minimizar, a tela volta para "Passe o celular" (IMP-08.2, IMP-09.1).
 */
export function Distribution({
  game,
  nameOf,
  onConfirm,
}: {
  game: ImpostorGame;
  nameOf: (id: PlayerId) => string;
  onConfirm: () => void;
}) {
  const theme = useTheme();
  const [openFor, setOpenFor] = useState<PlayerId | null>(null);
  useHideSecret(() => setOpenFor(null));
  const playerId = nextToReveal(game);
  if (playerId == null) return null;

  if (openFor !== playerId) {
    return (
      <PassPhone
        name={nameOf(playerId)}
        note={`${game.revealed + 1} de ${game.participants.length}`}
        onReveal={() => setOpenFor(playerId)}
      />
    );
  }

  const reveal = revealFor(game, playerId);
  return (
    <View style={styles.reveal}>
      <ThemedText themeColor="textSecondary">{nameOf(playerId)}</ThemedText>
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
            onConfirm();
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
