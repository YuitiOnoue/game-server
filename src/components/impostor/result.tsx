import { StyleSheet, View } from 'react-native';

import { InlinePlayerName } from '@/components/player-color-mark';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { PlayerChips } from '@/components/player-chips';
import { PrimaryButton } from '@/components/primary-button';
import { ThemedText } from '@/components/themed-text';
import { ACTION_ICONS } from '@/constants/icons';
import { Spacing } from '@/constants/theme';
import { canUndo, pointsOf, winReasonText, type ImpostorGame } from '@/domain/impostor';
import type { PlayerId } from '@/domain/teams';
import { useTheme } from '@/hooks/use-theme';

type ResultProps = {
  game: ImpostorGame;
  nameOf: (id: PlayerId) => string;
  colors: PlayerColorMap;
  onDone: () => void;
  /** IMP-06.4: só enquanto não houver outra partida. */
  onUndo: () => void;
};

/** Tela final (IMP-06.3): lado vencedor, motivo, impostores, palavra e dica. */
export function Result({ game, nameOf, colors, onDone, onUndo }: ResultProps) {
  const theme = useTheme();
  const result = game.result;
  if (!result) return null;
  const impostorsWon = result.winner === 'impostors';
  const plural = game.impostors.length > 1;
  const points = pointsOf(game);
  const value = points.values().next().value ?? 0;

  return (
    <>
      <View
        style={[styles.banner, { backgroundColor: impostorsWon ? theme.danger : theme.accent }]}>
        <ThemedText
          type="subtitle"
          style={[styles.center, { color: theme.onAccent }]}
          accessibilityRole="header">
          {impostorsWon
            ? plural
              ? 'Os impostores venceram!'
              : 'O impostor venceu!'
            : 'Os inocentes venceram!'}
        </ThemedText>
        <ThemedText style={[styles.center, { color: theme.onAccent }]}>
          {result.reason === 'wordGuessed' && result.guesserId != null ? (
            <>
              <InlinePlayerName name={nameOf(result.guesserId)} color={colors[result.guesserId]} />{' '}
              (impostor) acertou a palavra
            </>
          ) : (
            winReasonText(result, nameOf)
          )}
        </ThemedText>
      </View>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold">{plural ? 'Impostores' : 'Impostor'}</ThemedText>
        <PlayerChips
          names={game.impostors.map(nameOf)}
          colors={game.impostors.map((id) => colors[id])}
        />
      </View>

      <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold">Palavra</ThemedText>
        <ThemedText type="subtitle" accessibilityLabel={`Palavra: ${game.word.text}`}>
          {game.word.text}
        </ThemedText>
        {game.word.hint !== '' && (
          <>
            <ThemedText type="smallBold">Dica</ThemedText>
            <ThemedText accessibilityLabel={`Dica: ${game.word.hint}`}>{game.word.hint}</ThemedText>
          </>
        )}
      </View>

      {/* IMP-07.1: pontos para cada jogador do lado vencedor, inclusive eliminados. */}
      {value > 0 && (
        <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="smallBold">
            +{value} {value === 1 ? 'ponto' : 'pontos'} para cada um
          </ThemedText>
          <PlayerChips
            names={[...points.keys()].map(nameOf)}
            colors={[...points.keys()].map((id) => colors[id])}
          />
        </View>
      )}

      <PrimaryButton icon={ACTION_ICONS.vitoria} label="Ver placar do Impostor" onPress={onDone} />
      {canUndo(game) && (
        <PrimaryButton
          icon={ACTION_ICONS.desfazer}
          label="Desfazer última marcação"
          variant="secondary"
          onPress={onUndo}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    padding: Spacing.four,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
});
