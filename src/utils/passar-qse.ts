/** Termina a vez na tela do jogo, com o tempo medido ali (QSE-04.7) e o timer da seguinte. */
type PassarNaTela = (sessionId: number, jogador: number, jogada: number) => void;

let naTela: PassarNaTela | null = null;

/**
 * Ponte entre a raiz do app, que recebe o "Passar a vez" do convidado (QSE-07.11), e a tela do
 * jogo no host. Com a tela fechada, não há tempo nem timer correndo, e a raiz passa a vez sozinha.
 */
export const passarQse = {
  registrar(passar: PassarNaTela): () => void {
    naTela = passar;
    return () => {
      if (naTela === passar) naTela = null;
    };
  },
  /** `false` se a tela do jogo não está aberta. */
  pedir(sessionId: number, jogador: number, jogada: number): boolean {
    naTela?.(sessionId, jogador, jogada);
    return naTela !== null;
  },
};
