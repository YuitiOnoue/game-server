import { countReport, MAX_NEW_PER_DAY, MAX_REPORTS_PER_DAY, type DayCount } from './error-limits';

function send(times: number, known: boolean, start?: DayCount) {
  let count = start;
  let accepted = 0;
  for (let i = 0; i < times; i++) {
    const result = countReport(count, 1, known);
    if (result.accepted) accepted++;
    count = result.next ?? count;
  }
  return { count, accepted };
}

describe('limites diários de erros (RNF-13)', () => {
  it('descarta erros novos demais no dia e conta quantos', () => {
    const { count, accepted } = send(MAX_NEW_PER_DAY + 7, false);
    expect(accepted).toBe(MAX_NEW_PER_DAY);
    expect(count?.dropped).toBe(7);
  });

  it('com o limite de novos cheio, um erro conhecido continua somando', () => {
    const { count } = send(MAX_NEW_PER_DAY + 1, false);
    expect(countReport(count, 1, true).accepted).toBe(true);
  });

  it('para de gravar no limite de envios e volta no dia seguinte', () => {
    const { count, accepted } = send(MAX_REPORTS_PER_DAY + 10, true);
    expect(accepted).toBe(MAX_REPORTS_PER_DAY);
    expect(countReport(count, 1, true)).toEqual({ accepted: false, next: null });
    expect(countReport(count, 2, false)).toEqual({
      accepted: true,
      next: { day: 2, reports: 1, fresh: 1, dropped: 0 },
    });
  });
});
