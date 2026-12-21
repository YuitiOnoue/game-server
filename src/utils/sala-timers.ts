// RF-14.9: espera exponencial nas quedas e ping depois de a sala confirmar a conexão.
const ESPERAS = [1000, 2000, 4000, 8000, 15000] as const;
const INTERVALO_PING = 25_000;

export class SalaTimers {
  private tentativa = 0;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private ping: ReturnType<typeof setInterval> | null = null;

  agendarReconexao(conectar: () => void): void {
    if (this.retry != null) return;
    const espera = ESPERAS[this.tentativa];
    this.tentativa = Math.min(this.tentativa + 1, ESPERAS.length - 1);
    this.retry = setTimeout(() => {
      this.retry = null;
      conectar();
    }, espera);
  }

  cancelarReconexao(): void {
    if (this.retry != null) clearTimeout(this.retry);
    this.retry = null;
  }

  confirmouConexao(enviarPing: () => void): void {
    this.reiniciar();
    this.ping = setInterval(enviarPing, INTERVALO_PING);
  }

  desconectou(): void {
    this.cancelarReconexao();
    if (this.ping != null) clearInterval(this.ping);
    this.ping = null;
  }

  reiniciar(): void {
    this.desconectou();
    this.tentativa = 0;
  }
}
