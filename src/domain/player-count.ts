/**
 * RF-10.13: por que um jogo não pode começar com os jogadores da sessão, ou `null` se há
 * jogadores suficientes. O mínimo vem da constante de cada jogo.
 */
export function missingPlayers(min: number, playerCount: number): string | null {
  const missing = min - playerCount;
  if (missing <= 0) return null;
  return `Precisa de ${min} jogadores. ${missing === 1 ? 'Falta 1' : `Faltam ${missing}`}.`;
}
