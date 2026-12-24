import { removalMessage, returnMessage } from './player-departure';

describe('confirmação de remover (RF-01.7)', () => {
  it.each([
    [{ leaves: 1, blocksPhrase: false }, false, 'Caio sai da partida em andamento.'],
    [
      { leaves: 2, blocksPhrase: false },
      true,
      'Caio sai das partidas em andamento. O celular de Caio é desconectado da sala.',
    ],
    [{ leaves: 0, blocksPhrase: true }, false, 'Adivinhe a frase não continua sem Caio.'],
    [{ leaves: 0, blocksPhrase: false }, false, 'O jogo em andamento continua como está.'],
  ])('%j, com aparelho: %s', (impact, hasDevice, message) => {
    expect(removalMessage('Caio', impact, hasDevice)).toBe(message);
  });
});

it('diz com quantos pontos a pessoa saiu (RF-01.7)', () => {
  const caio = (matches: { label: string; points: number }[]) => ({ id: 1, name: 'Caio', matches });
  expect(returnMessage(caio([{ label: 'Uno', points: 1 }]))).toBe(
    'Caio saiu da partida com 1 ponto.',
  );
  expect(
    returnMessage(
      caio([
        { label: 'Uno', points: 2 },
        { label: 'Partida livre', points: 0 },
      ]),
    ),
  ).toBe('Caio saiu das partidas com estes pontos: Uno: 2 pontos; Partida livre: 0 pontos.');
});
