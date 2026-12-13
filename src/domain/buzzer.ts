export type Side = 1 | 2;

/** RF-17: processa os toques na ordem recebida, mesmo no mesmo ciclo de renderização. */
export function buzzerWinner(winner: Side | null, action: Side | 'reset'): Side | null {
  return action === 'reset' ? null : (winner ?? action);
}
