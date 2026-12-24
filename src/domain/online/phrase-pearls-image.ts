/**
 * Imagem das "Pérolas da partida" para compartilhar (FRA-05.4): o que entra nela e o texto que vai
 * no lugar quando o aparelho não consegue criar a imagem. TypeScript puro, sem React Native.
 */
import { formatSeconds } from '../timer';
import type { PearlsView, PearlView } from './adivinhe-a-frase';

/** Máximo de frases na imagem. Com frases longas, a moldura mostra menos (`ResultImage`). */
export const MAX_IMAGE_PEARLS = 5;

export const pearlTime = (elapsedMs: number) => formatSeconds(Math.floor(elapsedMs / 1000));

export const votesText = (votes: number) =>
  votes === 0 ? 'Sem votação' : votes === 1 ? '1 voto' : `${votes} votos`;

export const outcomeText = ({ guessed, elapsedMs }: PearlView) =>
  guessed ? `Acertou em ${pearlTime(elapsedMs)}` : 'Não acertou';

export const morePearlsText = (count: number) =>
  count === 1 ? 'e mais 1 frase' : `e mais ${count} frases`;

/** As mais votadas primeiro; no empate, a ordem da partida. `total` conta as que ficaram de fora. */
export function imagePearls({ pearls, omitted }: PearlsView): {
  pearls: PearlView[];
  total: number;
} {
  return {
    pearls: [...pearls].sort((a, b) => b.votes - a.votes).slice(0, MAX_IMAGE_PEARLS),
    total: pearls.length + omitted,
  };
}

export function pearlsText(view: PearlsView): string {
  const { fastest, slowest } = view;
  const { pearls, total } = imagePearls(view);
  const more = total - pearls.length;
  return [
    'Adivinhe a frase: pérolas da partida',
    '',
    fastest
      ? `Acerto mais rápido: ${fastest.player.name}, ${pearlTime(fastest.elapsedMs)}`
      : 'Ninguém acertou nesta partida.',
    ...(slowest
      ? [`Acerto mais demorado: ${slowest.player.name}, ${pearlTime(slowest.elapsedMs)}`]
      : []),
    ...pearls.flatMap((pearl) => [
      '',
      `“${pearl.text}”`,
      `${pearl.author.name} escreveu para ${pearl.turn.name}. ${outcomeText(pearl)} · ${votesText(pearl.votes)}`,
    ]),
    ...(more > 0 ? ['', morePearlsText(more)] : []),
  ].join('\n');
}
