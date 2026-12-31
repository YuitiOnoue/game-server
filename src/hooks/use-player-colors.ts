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

/** Cor cheia de uma peça do jogador ou time, com letra branca por cima. Sem posição, é neutra. */
export function pieceColors(slot?: number) {
  const { fill, fillEdge, neutralFill, neutralEdge } = PlayerColors;
  return slot === undefined
    ? { bg: neutralFill, edge: neutralEdge }
    : { bg: fill[slot % fill.length], edge: fillEdge[slot % fill.length] };
}

export type PlayerColorMap = Readonly<Partial<Record<number, string>>>;
export type PlayerColorSlots = Readonly<Partial<Record<number, number>>>;

/** Cor de cada jogador da sessão. Vazio com `sessionId` nulo (nenhuma sala aberta). */
export function usePlayerColorSlots(sessionId: number | null): PlayerColorSlots {
  const db = useDatabase();
  return useDbQuery(
    () =>
      sessionId === null
        ? {}
        : Object.fromEntries(
            playerColorsQuery(db, sessionId)
              .all()
              .map((row) => [row.playerId, row.slot]),
          ),
    [playerColors],
    sessionId ?? '',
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
