import type { ScoreKey } from '@/domain/scoring';
import { usePlayerPalette } from '@/hooks/use-player-colors';

/** RNF-11: a cor segue a ordem fixa de quem pontua, mesmo em listas reordenadas. */
export function useScoreColors(competitors: readonly ScoreKey[] = []): Record<ScoreKey, string> {
  const colorAt = usePlayerPalette();
  const byRegistration = [...competitors].sort((a, b) => Number(a.slice(2)) - Number(b.slice(2)));
  return Object.fromEntries(byRegistration.map((key, index) => [key, colorAt(index)]));
}
