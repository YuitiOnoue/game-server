import { StyleSheet, View } from 'react-native';

import { InlinePlayerName, PlayerColorMark } from '@/components/player-color-mark';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { teamName } from '@/domain/teams';
import type { PlayerColorMap } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

type TeamListProps = {
  teams: readonly { playerId: number; name: string }[][];
  playerColors: PlayerColorMap;
  /** `compact` mostra cada time numa linha, para o menu principal. */
  variant?: 'full' | 'compact';
};

/** Exibe os times sorteados com nomes fixos "Time 1", "Time 2"… (RF-02.8). */
export function TeamList({ teams, playerColors, variant = 'full' }: TeamListProps) {
  const theme = useTheme();

  if (variant === 'compact') {
    return (
      <View style={styles.compact}>
        {teams.map((team, index) => (
          <ThemedText key={index} accessibilityLabel={`${teamName(index)}: ${namesOf(team)}`}>
            <ThemedText type="smallBold">{teamName(index)}: </ThemedText>
            {team.length === 0
              ? 'sem jogadores'
              : team.map(({ playerId, name }, i) => (
                  <ThemedText key={playerId}>
                    {i > 0 ? ', ' : ''}
                    <InlinePlayerName name={name} color={playerColors[playerId]} />
                  </ThemedText>
                ))}
          </ThemedText>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.full}>
      {teams.map((team, index) => (
        <View
          key={index}
          accessibilityLabel={`${teamName(index)}: ${namesOf(team)}`}
          style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
          <View style={styles.header}>
            <ThemedText type="subtitle" style={styles.title}>
              {teamName(index)}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {team.length} {team.length === 1 ? 'jogador' : 'jogadores'}
            </ThemedText>
          </View>
          {team.length === 0 ? (
            <ThemedText themeColor="textSecondary">Sem jogadores</ThemedText>
          ) : (
            team.map((player) => (
              <View key={player.playerId} style={styles.playerRow}>
                <PlayerColorMark color={playerColors[player.playerId]} />
                <ThemedText style={styles.player}>{player.name}</ThemedText>
              </View>
            ))
          )}
        </View>
      ))}
    </View>
  );
}

function namesOf(team: readonly { name: string }[]): string {
  return team.length === 0 ? 'sem jogadores' : team.map((p) => p.name).join(', ');
}

const styles = StyleSheet.create({
  full: {
    gap: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: Spacing.one,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  player: {
    flexShrink: 1,
    fontSize: 20,
    lineHeight: 28,
  },
  compact: {
    gap: Spacing.one,
  },
});
