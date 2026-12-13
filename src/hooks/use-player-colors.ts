import { PlayerColors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function usePlayerPalette() {
  const palette = PlayerColors.line[useColorScheme()];
  return (index: number) => palette[index % palette.length];
}

/** RF-01.15: a ordem de cadastro é independente da ordem exibida e do sorteio. */
export function usePlayerColors(players: readonly { id: number }[]): Record<number, string> {
  const colorAt = usePlayerPalette();
  return Object.fromEntries(
    [...players].sort((a, b) => a.id - b.id).map(({ id }, index) => [id, colorAt(index)]),
  );
}
