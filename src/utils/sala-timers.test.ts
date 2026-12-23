import { SalaTimers } from './sala-timers';

describe('temporizadores da sala (RF-14.9)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('agenda uma tentativa com espera de 1, 2, 4, 8 e até 15 segundos', () => {
    const timers = new SalaTimers();
    const reconnect = jest.fn();
    for (const [index, delay] of [1000, 2000, 4000, 8000, 15000, 15000].entries()) {
      timers.agendarReconexao(reconnect);
      timers.agendarReconexao(reconnect);
      jest.advanceTimersByTime(delay - 1);
      expect(reconnect).toHaveBeenCalledTimes(index);
      jest.advanceTimersByTime(1);
      expect(reconnect).toHaveBeenCalledTimes(index + 1);
    }
  });

  it('cancela a tentativa pendente e a confirmação restaura a espera inicial', () => {
    const timers = new SalaTimers();
    const reconnect = jest.fn();
    timers.agendarReconexao(reconnect);
    timers.cancelarReconexao();
    jest.advanceTimersByTime(15000);
    expect(reconnect).not.toHaveBeenCalled();
    timers.confirmouConexao(jest.fn());
    timers.desconectou();
    timers.agendarReconexao(reconnect);
    jest.advanceTimersByTime(1000);
    expect(reconnect).toHaveBeenCalledTimes(1);
  });

  it('envia ping uma vez por intervalo e para quando desconecta', () => {
    const timers = new SalaTimers();
    const ping = jest.fn();
    timers.confirmouConexao(ping);
    timers.confirmouConexao(ping);
    jest.advanceTimersByTime(24999);
    expect(ping).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(ping).toHaveBeenCalledTimes(1);
    timers.desconectou();
    jest.advanceTimersByTime(50000);
    expect(ping).toHaveBeenCalledTimes(1);
  });
});
