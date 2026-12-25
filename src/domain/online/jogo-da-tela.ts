/** De qual jogo é a tela do convidado, para o "Como se joga" (RF-14.17). */
import { isGuidedGame, type GuidedGame } from '../game-guides';
import { ehTelaImpostor } from './impostor';
import type { TelaConvidado } from './lobby';

/** Jogo em andamento na tela. `null` na espera sem jogo e no que não tem resumo, como o placar. */
export function jogoDaTela(tela: TelaConvidado): GuidedGame | null {
  switch (tela.tela) {
    case 'espera':
    case 'impostor-placar':
      // Só a distribuição do Impostor manda esse andamento (IMP-10.5).
      return tela.andamento?.tipo === 'papel' ? impostorOuLocal(tela.andamento) : null;
    case 'palavra-proibida':
    case 'palavra-proibida-escrever':
      // A Mímica usa as mesmas telas (MIM-02).
      return tela.mimica ? 'mimica' : 'palavra-proibida';
    case 'adivinhe-a-frase-perolas':
      return 'adivinhe-a-frase';
    default:
      if (ehTelaImpostor(tela)) return impostorOuLocal(tela);
      return isGuidedGame(tela.tela) ? tela.tela : null;
  }
}

/** LOC-09: o Local secreto é o Impostor com outra descrição. */
const impostorOuLocal = ({ localSecreto }: { localSecreto?: true }): GuidedGame =>
  localSecreto ? 'local-secreto' : 'impostor';

/** Lê o jogo que o host escolheu. Um jogo que esta página não conhece fica de fora. */
export function lerJogoEscolhido(v: unknown): { jogo?: GuidedGame } {
  return isGuidedGame(v) ? { jogo: v } : {};
}
