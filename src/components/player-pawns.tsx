import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { PlayerColors, Spacing } from '@/constants/theme';
import { pieceColors } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

export const initialOf = (name: string) => [...name][0]?.toLocaleUpperCase('pt-BR') ?? '';

/** Peão: círculo na cor do jogador ou time (RF-01.15), com a inicial ou o número. Decorativo. */
export function PlayerPawn({
  symbol,
  slot,
  size,
}: {
  symbol: string;
  slot?: number;
  size: number;
}) {
  return (
    <View
      testID="player-pawn"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.pawn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: pieceColors(slot).bg,
        },
      ]}>
      <ThemedText
        maxFontSizeMultiplier={1.2}
        style={[styles.initial, { fontSize: size * 0.46, lineHeight: size * 0.58 }]}>
        {symbol}
      </ThemedText>
    </View>
  );
}

type Player = { id: number; name: string; slot?: number };

/** Em tela estreita, ou com a letra do aparelho maior, duas colunas partiriam os nomes. */
function useTwoColumns() {
  const { width, fontScale } = useWindowDimensions();
  return width / fontScale >= 340;
}

/** Jogadores da sessão em duas colunas, cada um com o peão e o nome inteiro (RF-01.13). */
export function PlayerList({ players }: { players: readonly Player[] }) {
  const twoColumns = useTwoColumns();
  return (
    <View
      accessibilityRole="list"
      accessibilityLabel={`Jogadores (${players.length})`}
      style={styles.columns}>
      {players.map((player) => (
        <View key={player.id} role="listitem" style={twoColumns ? styles.half : styles.full}>
          <PlayerRow {...player} />
        </View>
      ))}
    </View>
  );
}

/** Times lado a lado, dois por linha, com os jogadores de cada um (RF-02.9). */
export function TeamColumns({
  teams,
}: {
  teams: readonly { name: string; players: readonly Player[] }[];
}) {
  const theme = useTheme();
  const twoColumns = useTwoColumns();
  return (
    <View style={[styles.columns, styles.teams]}>
      {teams.map(({ name, players }, index) => (
        <View
          key={name}
          accessibilityLabel={`${name}: ${players.map((p) => p.name).join(', ') || 'sem jogadores'}`}
          style={twoColumns ? styles.half : styles.full}>
          {twoColumns && index % 2 === 1 && (
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
          )}
          <ThemedText type="smallBold" themeColor="textSecondary">
            {name}
          </ThemedText>
          {players.length === 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              Sem jogadores
            </ThemedText>
          )}
          {players.map((player) => (
            <PlayerRow key={player.id} {...player} />
          ))}
        </View>
      ))}
    </View>
  );
}

function PlayerRow({ name, slot }: Player) {
  return (
    <View style={styles.player}>
      <PlayerPawn symbol={initialOf(name)} slot={slot} size={28} />
      <ThemedText type="small" style={styles.name}>
        {name}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: '4%',
  },
  teams: {
    rowGap: Spacing.three,
  },
  half: {
    width: '48%',
  },
  full: {
    width: '100%',
  },
  divider: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: -Spacing.two,
    width: 1,
  },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: 3,
  },
  pawn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: PlayerColors.onFill,
    fontWeight: 600,
  },
  name: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 20,
  },
});
