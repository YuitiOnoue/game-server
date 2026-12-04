import { customDiceQuery } from "@/db/dice-repository";
import { customDice, players } from "@/db/schema";
import { sessionPlayersQuery } from "@/db/sessions-repository";
import type { AppDatabase } from "@/db/types";
import { useDbQuery } from "@/db/use-db-query";
import { availableDice, type DieType } from "@/domain/dice";

/**
 * Tipos de dado da sessão: padrão, "Jogadores" (com os jogadores atuais) e os
 * personalizados. Atualiza quando dados ou jogadores mudam.
 */
export function useSessionDice(db: AppDatabase, sessionId: number): DieType[] {
  const custom = useDbQuery(
    () => customDiceQuery(db, sessionId).all(),
    [customDice],
    sessionId,
  );
  const playerNames = useDbQuery(
    () =>
      sessionPlayersQuery(db, sessionId)
        .all()
        .map((p) => p.name),
    [players],
    sessionId,
  );
  return availableDice(custom, playerNames);
}
