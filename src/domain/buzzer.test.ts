import { buzzerWinner } from './buzzer';

test('RF-17: o primeiro toque trava a rodada até o reinício', () => {
  const first = buzzerWinner(null, 2);
  expect(first).toBe(2);
  expect(buzzerWinner(first, 1)).toBe(2);
  const next = buzzerWinner(first, 'reset');
  expect(next).toBeNull();
  expect(buzzerWinner(buzzerWinner(next, 1), 2)).toBe(1);
});
