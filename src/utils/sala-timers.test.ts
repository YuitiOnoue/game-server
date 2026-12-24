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

  it('cancela a tentativa pendente', () => {
    const timers = new SalaTimers();
    const reconnect = jest.fn();
    timers.agendarReconexao(reconnect);
    timers.cancelarReconexao();
    jest.advanceTimersByTime(15000);
    expect(reconnect).not.toHaveBeenCalled();
  });

  it('continua esperando mais quando a conexão cai logo depois de confirmada', () => {
    const timers = new SalaTimers();
    const reconnect = jest.fn();
    for (const [index, delay] of [1000, 2000, 4000, 8000, 15000, 15000].entries()) {
      timers.agendarReconexao(reconnect);
      jest.advanceTimersByTime(delay - 1);
      expect(reconnect).toHaveBeenCalledTimes(index);
      jest.advanceTimersByTime(1);
      expect(reconnect).toHaveBeenCalledTimes(index + 1);
      timers.confirmouConexao(jest.fn());
      jest.advanceTimersByTime(24999);
      timers.desconectou();
    }
  });

  it('volta à espera inicial quando a conexão dura até o primeiro ping', () => {
    const timers = new SalaTimers();
    const reconnect = jest.fn();
    timers.agendarReconexao(reconnect);
    jest.advanceTimersByTime(1000);
    timers.confirmouConexao(jest.fn());
    jest.advanceTimersByTime(25000);
    timers.desconectou();
    timers.agendarReconexao(reconnect);
    jest.advanceTimersByTime(1000);
    expect(reconnect).toHaveBeenCalledTimes(2);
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
