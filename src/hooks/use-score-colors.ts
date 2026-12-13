import type { ScoreKey } from '@/domain/scoring';
import { usePlayerPalette, type PlayerColorMap } from '@/hooks/use-player-colors';
import { useTheme } from '@/hooks/use-theme';

/** RNF-11: a cor segue a ordem fixa de quem pontua, mesmo em listas reordenadas. */
export function useScoreColors(
  players: PlayerColorMap,
  competitors: readonly ScoreKey[] = [],
): Record<ScoreKey, string> {
  const colorAt = usePlayerPalette();
  const neutral = useTheme().textSecondary;
  return Object.fromEntries(
    competitors.map((key) => {
      const id = Number(key.slice(2));
      return [key, key.startsWith('t:') ? colorAt(id) : (players[id] ?? neutral)];
    }),
  );
}
