import { missingPlayers } from './player-count';

test('diz quantos jogadores faltam para o mínimo do jogo (RF-10.13)', () => {
  expect(missingPlayers(4, 2)).toBe('Precisa de 4 jogadores. Faltam 2.');
  expect(missingPlayers(2, 1)).toBe('Precisa de 2 jogadores. Falta 1.');
  expect(missingPlayers(2, 2)).toBeNull();
  expect(missingPlayers(0, 1)).toBeNull();
});
