/**
 * Escolha de quem começou pela Partida offline (RF-14.16): o jogo que também existe online fica só
 * no celular do host, mesmo com a sala aberta. Ausente, vai para os aparelhos quando houver sala.
 */
export type OneDevice = { oneDevice?: true };

/** O jogo em andamento (se houver) usa os aparelhos da sala? */
export function inRoom(game: OneDevice | null | undefined): boolean {
  return !!game && !game.oneDevice;
}
