import { PlayerColors } from '@/constants/theme';
import type { ScoreKey } from '@/domain/scoring';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** RNF-11: a cor segue a ordem fixa de quem pontua, mesmo em listas reordenadas. */
export function useScoreColors(competitors: readonly ScoreKey[] = []): Record<ScoreKey, string> {
  const palette = PlayerColors.line[useColorScheme()];
  return Object.fromEntries(
    competitors.map((key, index) => [key, palette[index % palette.length]]),
  );
}
