import { gameKey } from './ranking';

/**
 * Várias partidas em andamento na sessão (RF-01.3): no máximo uma por jogo. O jogo
 * é o nome da partida (preset ou "Nome no ranking"), comparado como no ranking
 * (RF-02.3.2); as partidas sem nome contam como um jogo só.
 */
export function sameGame(a: string | null | undefined, b: string | null | undefined): boolean {
  return gameKey(a ?? '') === gameKey(b ?? '');
}

/** Partida em andamento do mesmo jogo, se houver. */
export function findSameGame<T extends { gameName: string | null }>(
  active: readonly T[],
  gameName: string | null | undefined,
): T | undefined {
  return active.find((row) => sameGame(row.gameName, gameName));
}

/** Rótulo do botão que volta à partida: "Continuar Truco", ou "Continuar partida" sem nome. */
export function continueLabel(gameName: string | null | undefined): string {
  const name = gameName?.trim();
  return name ? `Continuar ${name}` : 'Continuar partida';
}

/** Nome da partida em andamento para separar várias na mesma tela: o jogo, ou "Partida livre". */
export function activeMatchLabel(gameName: string | null | undefined): string {
  return gameName?.trim() || 'Partida livre';
}
