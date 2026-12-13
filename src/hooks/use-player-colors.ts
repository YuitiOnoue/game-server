import { PlayerColors } from '@/constants/theme';
import { useDatabase } from '@/components/database-provider';
import { playerColorsQuery } from '@/db/player-colors-repository';
import { playerColors } from '@/db/schema';
import { useDbQuery } from '@/db/use-db-query';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function usePlayerPalette() {
  const palette = PlayerColors.line[useColorScheme()];
  return (index: number) => palette[index % palette.length];
}

export type PlayerColorMap = Readonly<Partial<Record<number, string>>>;
export type PlayerColorSlots = Readonly<Partial<Record<number, number>>>;

export function usePlayerColorSlots(sessionId: number): PlayerColorSlots {
  const db = useDatabase();
  return useDbQuery(
    () =>
      Object.fromEntries(
        playerColorsQuery(db, sessionId)
          .all()
          .map((row) => [row.playerId, row.slot]),
      ),
    [playerColors],
    sessionId,
  );
}

/** RF-01.15: a identidade persiste mesmo depois que o jogador sai da sessão. */
export function usePlayerColors(sessionId: number): PlayerColorMap {
  const slots = usePlayerColorSlots(sessionId);
  const colorAt = usePlayerPalette();
  return Object.fromEntries(
    Object.entries(slots).flatMap(([id, slot]) =>
      slot !== undefined && Number.isSafeInteger(slot) && slot >= 0 ? [[id, colorAt(slot)]] : [],
    ),
  );
}
